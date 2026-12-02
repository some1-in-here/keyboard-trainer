import {createHash, randomBytes} from "node:crypto";
import type {CookieOptions, NextFunction, Request, Response} from "express";
import type {Pool, PoolConnection, RowDataPacket} from "mysql2/promise";
import {config} from "../../config/env.js";
import {rows} from "../../database/pool.js";
import {HttpError} from "../../middleware/http.js";

export const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
export const secureCookieName = (name: string) => config.NODE_ENV === "production" ? "__Host-" + name : name;
export const cookieName = secureCookieName("kt_session");
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
export const newToken = () => randomBytes(32).toString("hex");
export const cookieOptions: CookieOptions = {
    httpOnly: true,
    secure: config.NODE_ENV === "production",
    sameSite: "lax",
    path: "/"
};

export interface User extends RowDataPacket {
    id: number;
    name: string;
    email: string;
    password: string;
    email_verified_at: number | null
}

export async function createSession(db: Pool | PoolConnection, userId: number) {
    const token = newToken();
    await db.execute("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)", [hashToken(token), userId, Date.now() + SESSION_TTL_MS]);
    return token;
}

export function setSession(res: Response, token: string) {
    res.cookie(cookieName, token, {...cookieOptions, maxAge: SESSION_TTL_MS});
}

export async function sessionUser(db: Pool, req: Request): Promise<User | null> {
    const token: unknown = req.cookies?.[cookieName];
    if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) return null;
    const [user] = await rows<User>(db, "SELECT u.* FROM user u JOIN sessions s ON s.user_id=u.id WHERE s.token_hash=? AND s.expires_at>?", [hashToken(token), Date.now()]);
    return user ?? null;
}

export function requireUser(db: Pool) {
    return async (req: Request, res: Response, next: NextFunction) => {
        const user = await sessionUser(db, req);
        if (!user) throw new HttpError(401, "Sign in required");
        res.locals.user = user;
        next();
    };
}

export function userId(res: Response): number {
    return (res.locals.user as User).id;
}

export function clearSession(res: Response) {
    res.clearCookie(cookieName, cookieOptions);
}
