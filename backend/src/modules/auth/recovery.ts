import {Router} from "express";
import {createHash, randomInt, timingSafeEqual} from "node:crypto";
import type {Pool, ResultSetHeader, RowDataPacket} from "mysql2/promise";
import nodemailer from "nodemailer";
import argon2 from "argon2";
import rateLimit from "express-rate-limit";
import {z} from "zod";
import {config} from "../../config/env.js";
import {rows, transaction} from "../../database/pool.js";
import {HttpError} from "../../middleware/http.js";
import {email, password} from "./schemas.js";
import {cookieOptions, hashToken, newToken, type User} from "./session.js";

const ttl = 5 * 60 * 1000, requestCookie = "kt_recovery",
    verifiedCookie = "kt_recovery_verified";

interface Recovery extends RowDataPacket {
    user_id: number;
    request_hash: string;
    code_hash: string;
    expires_at: number;
    attempts: number;
    verified_hash: string | null
}

const digest = (token: string, code: string) => createHash("sha256").update(token + ":" + code).digest("hex");

export function recoveryRoutes(db: Pool) {
    const router = Router();
    router.use("/recover", rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: 20,
        standardHeaders: "draft-8",
        legacyHeaders: false,
        message: {message: "Try again later"}
    }));
    router.post("/recover/getcode", async (req, res) => {
        const address = email.parse(req.body?.email);
        if (!config.EMAIL_ADDRESS || !config.EMAIL_PASSWORD) throw new HttpError(503, "Password recovery is not configured");
        const token = newToken(), code = String(randomInt(100000, 1000000));
        const [user] = await rows<User>(db, "SELECT * FROM user WHERE email=?", [address]);
        if (user) {
            await db.execute("INSERT INTO password_recovery(user_id,request_hash,code_hash,expires_at,attempts,verified_hash) VALUES(?,?,?,?,0,NULL) ON DUPLICATE KEY UPDATE request_hash=VALUES(request_hash),code_hash=VALUES(code_hash),expires_at=VALUES(expires_at),attempts=0,verified_hash=NULL", [user.id, hashToken(token), digest(token, code), Date.now() + ttl]);
            const mail = nodemailer.createTransport({
                host: config.SMTP_HOST,
                port: config.SMTP_PORT,
                secure: config.SMTP_PORT === 465,
                auth: {user: config.EMAIL_ADDRESS, pass: config.EMAIL_PASSWORD}
            });
            await mail.sendMail({
                from: config.EMAIL_ADDRESS,
                to: user.email,
                subject: "Keyboard Trainer recovery",
                text: "Your recovery code is " + code + ". It expires in five minutes."
            });
        }
        res.cookie(requestCookie, token, {...cookieOptions, maxAge: ttl});
        res.clearCookie(verifiedCookie, cookieOptions);
        res.status(202).json({message: "If the account exists, a code has been sent"});
    });
    router.post("/recover/verifycode", async (req, res) => {
        const code = z.string().regex(/^\d{6}$/).parse(String(req.body?.code ?? ""));
        const token: unknown = req.cookies?.[requestCookie];
        if (typeof token !== "string" || token.length !== 64) throw new HttpError(401, "Invalid or expired code");
        const [entry] = await rows<Recovery>(db, "SELECT * FROM password_recovery WHERE request_hash=? AND expires_at>? AND attempts<5 AND verified_hash IS NULL", [hashToken(token), Date.now()]);
        if (!entry) throw new HttpError(401, "Invalid or expired code");
        const [attempt] = await db.execute<ResultSetHeader>("UPDATE password_recovery SET attempts=attempts+1 WHERE request_hash=? AND attempts<5 AND verified_hash IS NULL AND expires_at>?", [hashToken(token), Date.now()]);
        if (!attempt.affectedRows || !timingSafeEqual(Buffer.from(entry.code_hash, "hex"), Buffer.from(digest(token, code), "hex"))) throw new HttpError(401, "Invalid or expired code");
        const verified = newToken();
        const [result] = await db.execute<ResultSetHeader>("UPDATE password_recovery SET verified_hash=? WHERE request_hash=? AND verified_hash IS NULL AND expires_at>?", [hashToken(verified), hashToken(token), Date.now()]);
        if (!result.affectedRows) throw new HttpError(401, "Invalid or expired code");
        res.cookie(verifiedCookie, verified, {
            ...cookieOptions,
            maxAge: Math.max(0, Number(entry.expires_at) - Date.now())
        });
        res.json({message: "Code verified"});
    });
    router.post("/recover/changepassword", async (req, res) => {
        const value = password.parse(req.body?.password),
            token: unknown = req.cookies?.[verifiedCookie];
        if (typeof token !== "string" || token.length !== 64) throw new HttpError(401, "Invalid or expired recovery");
        const hashed = await argon2.hash(value);
        await transaction(db, async conn => {
            const [entry] = await rows<Recovery>(conn, "SELECT * FROM password_recovery WHERE verified_hash=? AND expires_at>? FOR UPDATE", [hashToken(token), Date.now()]);
            if (!entry) throw new HttpError(401, "Invalid or expired recovery");
            await conn.execute("UPDATE user SET password=? WHERE id=?", [hashed, entry.user_id]);
            await conn.execute("DELETE FROM sessions WHERE user_id=?", [entry.user_id]);
            await conn.execute("DELETE FROM password_recovery WHERE user_id=?", [entry.user_id]);
        });
        res.clearCookie(requestCookie, cookieOptions);
        res.clearCookie(verifiedCookie, cookieOptions);
        res.json({message: "Password changed"});
    });
    return router;
}
