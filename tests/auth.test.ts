import {describe, expect, it} from "vitest";
import {cookieOptions, hashToken, newToken} from "../backend/src/modules/auth/session";
import {changePasswordSchema, loginSchema, registerSchema, updateProfileSchema} from "../backend/src/modules/auth/schemas";
import {csrf} from "../backend/src/middleware/http";
import type {Request, Response} from "express";

describe("authentication", () => {
    it("uses unpredictable tokens and stores digests", () => {
        const a = newToken(), b = newToken();
        expect(a).not.toBe(b);
        expect(a).toMatch(/^[a-f0-9]{64}$/);
        expect(hashToken(a)).not.toBe(a);
        expect(hashToken(a)).toHaveLength(64);
    });
    it("sets HttpOnly and SameSite", () => {
        expect(cookieOptions.httpOnly).toBe(true);
        expect(cookieOptions.sameSite).toBe("lax");
    });
    it("validates credentials", () => {
        expect(loginSchema.safeParse({email: "bad", password: "x"}).success).toBe(false);
        expect(registerSchema.safeParse({
            email: "a@b.com",
            name: "Alice",
            password: "x"
        }).success).toBe(false);
    });
    it("requires a current password for credential changes and a strong new password", () => {
        expect(changePasswordSchema.safeParse({password: "a long new password"}).success).toBe(false);
        expect(changePasswordSchema.safeParse({currentPassword: "old", password: "short"}).success).toBe(false);
        expect(changePasswordSchema.safeParse({currentPassword: "old", password: "a long new password"}).success).toBe(true);
        expect(updateProfileSchema.safeParse({name: "Alice", email: "a@b.com"}).success).toBe(false);
        expect(loginSchema.safeParse({email: "a@b.com", password: "legacy"}).success).toBe(true);
    });
    it("blocks requests without CSRF header", () => {
        let status = 0, next = false;
        const req = {method: "POST", get: () => undefined} as unknown as Request;
        const res = {
            status: (n: number) => {
                status = n;
                return res;
            }, json: () => res
        } as unknown as Response;
        csrf(req, res, () => {
            next = true;
        });
        expect(status).toBe(403);
        expect(next).toBe(false);
    });
});
