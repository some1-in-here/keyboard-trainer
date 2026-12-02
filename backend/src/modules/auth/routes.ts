import {Router, type Request, type Response} from "express";
import type {Pool, PoolConnection, RowDataPacket} from "mysql2/promise";
import rateLimit from "express-rate-limit";
import {rows, transaction} from "../../database/pool.js";
import {HttpError} from "../../middleware/http.js";
import {config} from "../../config/env.js";
import {clearSession, cookieName, createSession, setSession, hashToken, newToken, requireUser, type User, userId} from "./session.js";
import {changePasswordSchema, currentPassword, email, loginSchema, registerSchema, tokenSchema, updateProfileSchema} from "./schemas.js";
import {hashPassword, verifyPassword} from "./passwords.js";
import {allowMail, mailLimit, requireMail, sendMail} from "./mail.js";

interface Verification extends RowDataPacket {
    email: string;
    user_id: number | null;
}

const ttl = 15 * 60_000;
const limiter = (limit: number) => rateLimit({
    windowMs: 15 * 60_000, limit, standardHeaders: "draft-8", legacyHeaders: false,
    message: {message: "Try again later"}
});
const userLimiter = (limit: number) => rateLimit({
    windowMs: 15 * 60_000, limit, keyGenerator: (_req: Request, res: Response) => String(userId(res)),
    standardHeaders: "draft-8", legacyHeaders: false
});

async function lockedUser(conn: PoolConnection, req: Request, res: Response): Promise<User> {
    const [user] = await rows<User>(conn, "SELECT * FROM user WHERE id=? FOR UPDATE", [userId(res)]);
    const token = tokenSchema.parse(req.cookies?.[cookieName]);
    const [session] = await rows<RowDataPacket>(conn, "SELECT user_id FROM sessions WHERE token_hash=? AND user_id=? AND expires_at>?", [hashToken(token), userId(res), Date.now()]);
    if (!user || !session) throw new HttpError(401, "Sign in required");
    return user;
}

async function confirmPassword(res: Response, value: string) {
    const user = res.locals.user as User;
    if (!await verifyPassword(user.password, value)) throw new HttpError(401, "Invalid current password");
    return user.password;
}
async function invalidateCredentials(conn: PoolConnection, id: number) {
    await conn.execute("DELETE FROM sessions WHERE user_id=?", [id]);
    await conn.execute("DELETE FROM password_recovery WHERE user_id=?", [id]);
    await conn.execute("DELETE FROM email_verification WHERE user_id=?", [id]);
}

function verificationLink(kind: "register" | "email", token: string) {
    return config.APP_ORIGIN + "/verify#" + kind + "-" + token;
}

export function authRoutes(db: Pool) {
    const router = Router(), auth = requireUser(db);

    // Registration starts with proof of mailbox ownership. No account or password
    // is created until the recipient explicitly completes the verification form.
    router.post("/register", limiter(10), mailLimit, async (req, res) => {
        const address = email.parse(req.body?.email);
        requireMail();
        if (allowMail(address)) {
            const [existing] = await rows<User>(db, "SELECT id FROM user WHERE email=?", [address]);
            if (!existing) {
                const token = newToken();
                await db.execute("DELETE FROM email_verification WHERE expires_at<=?", [Date.now()]);
                await db.execute("INSERT INTO email_verification(token_hash,email,user_id,expires_at) VALUES(?,?,NULL,?)", [hashToken(token), address, Date.now() + ttl]);
                sendMail(address, "Keyboard Trainer registration", "Complete your registration: " + verificationLink("register", token) + "\nThe link expires in 15 minutes. Ignore this message if you did not request it.");
            }
        }
        res.status(202).json({message: "If registration is available, check your email"});
    });

    router.post("/register/verify", limiter(10), async (req, res) => {
        const {token, name, password} = registerSchema.omit({email: true}).extend({token: tokenSchema}).parse(req.body);
        const digest = hashToken(token);
        const [candidate] = await rows<Verification>(db, "SELECT email,user_id FROM email_verification WHERE token_hash=? AND user_id IS NULL AND expires_at>?", [digest, Date.now()]);
        if (!candidate) throw new HttpError(401, "Invalid or expired link");
        const hashed = await hashPassword(password);
        await transaction(db, async conn => {
            const [entry] = await rows<Verification>(conn, "SELECT email,user_id FROM email_verification WHERE token_hash=? AND user_id IS NULL AND expires_at>? FOR UPDATE", [digest, Date.now()]);
            if (!entry) throw new HttpError(401, "Invalid or expired link");
            await conn.execute("INSERT INTO user(name,email,password,email_verified_at) VALUES(?,?,?,?)", [name, entry.email, hashed, Date.now()]);
            await conn.execute("DELETE FROM email_verification WHERE token_hash=?", [digest]);
        });
        res.status(201).json({message: "Account created"});
    });

    router.post("/login", limiter(20), async (req, res) => {
        const data = loginSchema.parse(req.body);
        const [user] = await rows<User>(db, "SELECT * FROM user WHERE email=?", [data.email]);
        if (!await verifyPassword(user?.password, data.password) || !user) throw new HttpError(401, "Invalid email or password");
        await db.execute("DELETE FROM sessions WHERE expires_at<=?", [Date.now()]);
        const token = await transaction(db, async conn => {
            const [fresh] = await rows<User>(conn, "SELECT * FROM user WHERE id=? FOR UPDATE", [user.id]);
            if (!fresh || fresh.password !== user.password || fresh.email !== user.email) throw new HttpError(401, "Invalid email or password");
            // Keep at most five sessions per account.
            const sessions = await rows<RowDataPacket>(conn, "SELECT token_hash FROM sessions WHERE user_id=? ORDER BY expires_at DESC,token_hash LIMIT 100 OFFSET 4", [user.id]);
            for (const session of sessions) await conn.execute("DELETE FROM sessions WHERE token_hash=? AND user_id=?", [session.token_hash, user.id]);
            return createSession(conn, user.id);
        });
        setSession(res, token);
        res.json({message: "Signed in"});
    });
    router.post("/authenticate", auth, (_req, res) => res.json({message: "Success authenticate"}));
    router.get("/users/me", auth, (_req, res) => {
        const {id, name, email, email_verified_at} = res.locals.user as User;
        res.json({id, name, email, emailVerified: email_verified_at !== null});
    });
    router.delete("/logout", async (req, res) => {
        const token = tokenSchema.safeParse(req.cookies?.[cookieName]);
        if (token.success) await db.execute("DELETE FROM sessions WHERE token_hash=?", [hashToken(token.data)]);
        clearSession(res);
        res.sendStatus(204);
    });
    router.patch("/users/me", auth, userLimiter(10), updateProfile);
    router.put("/changemaindata", auth, userLimiter(10), updateProfile);

    async function updateProfile(req: Request, res: Response) {
        const {name, email: address, currentPassword: value} = updateProfileSchema.parse(req.body);
        const expected = await confirmPassword(res, value);
        const current = res.locals.user as User;
        const needsVerification = current.email !== address || current.email_verified_at === null;
        if (needsVerification) {
            requireMail();
            if (!allowMail(address)) throw new HttpError(429, "Wait before requesting another verification email");
        }
        const token = needsVerification ? newToken() : null;
        await transaction(db, async conn => {
            const user = await lockedUser(conn, req, res);
            if (user.password !== expected || user.email !== current.email || user.email_verified_at !== current.email_verified_at) throw new HttpError(401, "Credentials changed; sign in again");
            await conn.execute("UPDATE user SET name=? WHERE id=?", [name, user.id]);
            if (token) {
                await conn.execute("DELETE FROM email_verification WHERE user_id=? OR expires_at<=?", [user.id, Date.now()]);
                await conn.execute("INSERT INTO email_verification(token_hash,email,user_id,expires_at) VALUES(?,?,?,?)", [hashToken(token), address, user.id, Date.now() + ttl]);
            }
        });
        if (token) sendMail(address, "Confirm your Keyboard Trainer email", "Open this link while signed in: " + verificationLink("email", token) + "\nThe link expires in 15 minutes.");
        res.json({message: token ? "Name saved. Confirm your email using the link sent to it." : "Profile saved"});
    }

    router.post("/users/me/email/verify", auth, userLimiter(10), async (req, res) => {
        const digest = hashToken(tokenSchema.parse(req.body?.token));
        await transaction(db, async conn => {
            const user = await lockedUser(conn, req, res);
            const [entry] = await rows<Verification>(conn, "SELECT email,user_id FROM email_verification WHERE token_hash=? AND user_id=? AND expires_at>? FOR UPDATE", [digest, user.id, Date.now()]);
            if (!entry) throw new HttpError(401, "Invalid or expired link");
            await conn.execute("UPDATE user SET email=?,email_verified_at=? WHERE id=?", [entry.email, Date.now(), user.id]);
            await invalidateCredentials(conn, user.id);
        });
        clearSession(res);
        res.json({message: "Email confirmed. Sign in again."});
    });

    router.put("/changepassword", auth, userLimiter(10), async (req, res) => {
        const data = changePasswordSchema.parse(req.body), expected = await confirmPassword(res, data.currentPassword);
        const hashed = await hashPassword(data.password);
        await transaction(db, async conn => {
            const user = await lockedUser(conn, req, res);
            if (user.password !== expected) throw new HttpError(401, "Credentials changed; sign in again");
            await conn.execute("UPDATE user SET password=? WHERE id=?", [hashed, user.id]);
            await invalidateCredentials(conn, user.id);
        });
        clearSession(res);
        res.json({message: "Password changed"});
    });
    router.delete("/resetprogress", auth, userLimiter(5), async (req, res) => {
        await transaction(db, async conn => {
            const user = await lockedUser(conn, req, res);
            await conn.execute("DELETE FROM user_statistic_typing WHERE user_id=?", [user.id]);
            await conn.execute("DELETE FROM user_statistic_texts WHERE user_id=?", [user.id]);
        });
        res.json({message: "Progress reset"});
    });
    router.delete("/deleteaccount", auth, userLimiter(5), async (req, res) => {
        const value = currentPassword.parse(req.body?.currentPassword), expected = await confirmPassword(res, value);
        await transaction(db, async conn => {
            const user = await lockedUser(conn, req, res);
            if (user.password !== expected) throw new HttpError(401, "Credentials changed; sign in again");
            await conn.execute("DELETE FROM user WHERE id=?", [user.id]);
        });
        clearSession(res);
        res.json({message: "Account deleted"});
    });
    return router;
}
