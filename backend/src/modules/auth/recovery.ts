import {Router} from "express";
import {createHash, randomInt, timingSafeEqual} from "node:crypto";
import type {Pool, ResultSetHeader, RowDataPacket} from "mysql2/promise";
import rateLimit from "express-rate-limit";
import {z} from "zod";
import {rows, transaction} from "../../database/pool.js";
import {HttpError} from "../../middleware/http.js";
import {email, password, tokenSchema} from "./schemas.js";
import {cookieOptions, hashToken, newToken, secureCookieName, type User} from "./session.js";
import {hashPassword} from "./passwords.js";
import {allowMail, mailLimit, requireMail, sendMail} from "./mail.js";

const ttl = 5 * 60_000, requestCookie = secureCookieName("kt_recovery"),
    verifiedCookie = secureCookieName("kt_recovery_verified");

interface Recovery extends RowDataPacket {
    user_id: number;
    request_hash: string;
    code_hash: string;
    expires_at: number;
    attempts: number;
    verified_hash: string | null;
}

const digest = (token: string, code: string) => createHash("sha256").update(token + ":" + code).digest("hex");
const invalid = () => new HttpError(401, "Invalid or expired recovery");

export function recoveryRoutes(db: Pool) {
    const router = Router();
    router.use("/recover", rateLimit({
        windowMs: 15 * 60_000, limit: 20,
        standardHeaders: "draft-8", legacyHeaders: false,
        message: {message: "Try again later"}
    }));
    router.post("/recover/getcode", mailLimit, async (req, res) => {
        const address = email.parse(req.body?.email);
        requireMail();
        if (allowMail(address)) {
            const token = newToken(), code = String(randomInt(100000, 1000000));
            const recipient = await transaction(db, async conn => {
                const [user] = await rows<User>(conn, "SELECT * FROM user WHERE email=? FOR UPDATE", [address]);
                if (!user || user.email_verified_at === null) return null;
                await conn.execute("INSERT INTO password_recovery(user_id,request_hash,code_hash,expires_at,attempts,verified_hash) VALUES(?,?,?,?,0,NULL) ON DUPLICATE KEY UPDATE request_hash=VALUES(request_hash),code_hash=VALUES(code_hash),expires_at=VALUES(expires_at),attempts=0,verified_hash=NULL", [user.id, hashToken(token), digest(token, code), Date.now() + ttl]);
                return user.email;
            });
            if (recipient) sendMail(recipient, "Keyboard Trainer recovery", "Your recovery code is " + code + ". It expires in five minutes.");
            res.cookie(requestCookie, token, {...cookieOptions, maxAge: ttl});
            res.clearCookie(verifiedCookie, cookieOptions);
        }
        res.status(202).json({message: "If the account exists, a code has been sent"});
    });
    router.post("/recover/verifycode", async (req, res) => {
        const code = z.string().regex(/^\d{6}$/).parse(String(req.body?.code ?? ""));
        const token = tokenSchema.safeParse(req.cookies?.[requestCookie]);
        if (!token.success) throw invalid();
        const key = hashToken(token.data);
        const [entry] = await rows<Recovery>(db, "SELECT * FROM password_recovery WHERE request_hash=? AND expires_at>? AND attempts<5 AND verified_hash IS NULL", [key, Date.now()]);
        if (!entry) throw invalid();
        const [attempt] = await db.execute<ResultSetHeader>("UPDATE password_recovery SET attempts=attempts+1 WHERE request_hash=? AND attempts<5 AND verified_hash IS NULL AND expires_at>?", [key, Date.now()]);
        if (!attempt.affectedRows || !timingSafeEqual(Buffer.from(entry.code_hash, "hex"), Buffer.from(digest(token.data, code), "hex"))) throw invalid();
        const verified = newToken();
        const [result] = await db.execute<ResultSetHeader>("UPDATE password_recovery SET verified_hash=? WHERE request_hash=? AND verified_hash IS NULL AND expires_at>?", [hashToken(verified), key, Date.now()]);
        if (!result.affectedRows) throw invalid();
        res.cookie(verifiedCookie, verified, {...cookieOptions, maxAge: Math.max(0, Number(entry.expires_at) - Date.now())});
        res.clearCookie(requestCookie, cookieOptions);
        res.json({message: "Code verified"});
    });
    router.post("/recover/changepassword", async (req, res) => {
        const value = password.parse(req.body?.password);
        const token = tokenSchema.safeParse(req.cookies?.[verifiedCookie]);
        if (!token.success) throw invalid();
        const key = hashToken(token.data);
        const [candidate] = await rows<Recovery>(db, "SELECT * FROM password_recovery WHERE verified_hash=? AND expires_at>?", [key, Date.now()]);
        if (!candidate) throw invalid();
        const hashed = await hashPassword(value);
        await transaction(db, async conn => {
            const [user] = await rows<User>(conn, "SELECT * FROM user WHERE id=? FOR UPDATE", [candidate.user_id]);
            if (!user || user.email_verified_at === null) throw invalid();
            const [entry] = await rows<Recovery>(conn, "SELECT * FROM password_recovery WHERE user_id=? AND verified_hash=? AND expires_at>? FOR UPDATE", [user.id, key, Date.now()]);
            if (!entry) throw invalid();
            await conn.execute("UPDATE user SET password=? WHERE id=?", [hashed, user.id]);
            await conn.execute("DELETE FROM sessions WHERE user_id=?", [user.id]);
            await conn.execute("DELETE FROM password_recovery WHERE user_id=?", [user.id]);
            await conn.execute("DELETE FROM email_verification WHERE user_id=?", [user.id]);
        });
        res.clearCookie(requestCookie, cookieOptions);
        res.clearCookie(verifiedCookie, cookieOptions);
        res.json({message: "Password changed"});
    });
    return router;
}
