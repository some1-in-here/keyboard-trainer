import {Router} from "express";
import type {Pool} from "mysql2/promise";
import argon2 from "argon2";
import rateLimit from "express-rate-limit";
import {rows, transaction} from "../../database/pool.js";
import {HttpError} from "../../middleware/http.js";
import {
    clearSession,
    cookieName,
    hashToken,
    issueSession,
    requireUser,
    type User,
    userId
} from "./session.js";
import {loginSchema, password, profileSchema, registerSchema} from "./schemas.js";

export function authRoutes(db: Pool) {
    const router = Router(), auth = requireUser(db), limit = rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: 30,
        standardHeaders: "draft-8",
        legacyHeaders: false,
        message: {message: "Try again later"}
    });
    router.post("/register", limit, async (req, res) => {
        const data = registerSchema.parse(req.body);
        await db.execute("INSERT INTO user(name,email,password) VALUES(?,?,?)", [data.name, data.email, await argon2.hash(data.password)]);
        res.status(201).json({message: "User created"});
    });
    router.post("/login", limit, async (req, res) => {
        const data = loginSchema.parse(req.body);
        const [user] = await rows<User>(db, "SELECT * FROM user WHERE email=?", [data.email]);
        if (!user || !await argon2.verify(user.password, data.password)) throw new HttpError(401, "Invalid email or password");
        await db.execute("DELETE FROM sessions WHERE expires_at<=?", [Date.now()]);
        await issueSession(db, res, user.id);
        res.json({message: "Signed in"});
    });
    router.post("/authenticate", auth, (_req, res) => res.json({message: "Success authenticate"}));
    router.get("/users/me", auth, (_req, res) => {
        const {id, name, email} = res.locals.user as User;
        res.json({id, name, email});
    });
    router.delete("/logout", async (req, res) => {
        const token: unknown = req.cookies?.[cookieName];
        if (typeof token === "string" && token.length === 64) await db.execute("DELETE FROM sessions WHERE token_hash=?", [hashToken(token)]);
        clearSession(res);
        res.sendStatus(204);
    });
    router.patch("/users/me", auth, updateProfile);
    router.put("/changemaindata", auth, updateProfile);

    async function updateProfile(req: import("express").Request, res: import("express").Response) {
        const {name, email} = profileSchema.parse(req.body);
        await db.execute("UPDATE user SET name=?,email=? WHERE id=?", [name, email, userId(res)]);
        res.json({message: "Profile saved"});
    }

    router.put("/changepassword", auth, limit, async (req, res) => {
        const value = password.parse(req.body?.password), id = userId(res);
        await transaction(db, async conn => {
            await conn.execute("UPDATE user SET password=? WHERE id=?", [await argon2.hash(value), id]);
            await conn.execute("DELETE FROM sessions WHERE user_id=?", [id]);
        });
        clearSession(res);
        res.json({message: "Password changed"});
    });
    router.delete("/resetprogress", auth, async (_req, res) => {
        const id = userId(res);
        await transaction(db, async conn => {
            await conn.execute("DELETE FROM user_statistic_typing WHERE user_id=?", [id]);
            await conn.execute("DELETE FROM user_statistic_texts WHERE user_id=?", [id]);
        });
        res.json({message: "Progress reset"});
    });
    router.delete("/deleteaccount", auth, async (_req, res) => {
        const id = userId(res);
        await transaction(db, async conn => {
            for (const sql of ["DELETE FROM user_statistic_typing WHERE user_id=?", "DELETE FROM user_statistic_texts WHERE user_id=?", "DELETE FROM password_recovery WHERE user_id=?", "DELETE FROM sessions WHERE user_id=?", "DELETE FROM user WHERE id=?"]) await conn.execute(sql, [id]);
        });
        clearSession(res);
        res.json({message: "Account deleted"});
    });
    return router;
}
