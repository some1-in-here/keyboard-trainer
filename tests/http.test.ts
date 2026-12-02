import {afterAll, beforeAll, describe, expect, it, vi} from "vitest";
import type {AddressInfo} from "node:net";
import type {Server} from "node:http";
import type {Pool} from "mysql2/promise";
import {createApp} from "../backend/src/server";

describe("HTTP API", () => {
    let server: Server;
    let origin: string;
    const execute = vi.fn();
    const db = {execute} as unknown as Pool;

    beforeAll(async () => {
        server = createApp(db).listen(0, "127.0.0.1");
        await new Promise<void>((resolve, reject) => {
            server.once("listening", resolve);
            server.once("error", reject);
        });
        origin = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
    });

    afterAll(async () => {
        if (server) await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    });

    it("rejects unauthenticated profile access without querying the database", async () => {
        const response = await fetch(origin + "/api/users/me");
        expect(response.status).toBe(401);
        expect(execute).not.toHaveBeenCalled();
    });

    it("rejects mutation without CSRF header", async () => {
        const response = await fetch(origin + "/api/logout", {method: "DELETE"});
        expect(response.status).toBe(403);
    });

    it("rejects cross-site mutation even with the custom header", async () => {
        const response = await fetch(origin + "/api/logout", {
            method: "DELETE",
            headers: {
                "X-Requested-With": "KeyboardTrainer",
                "Sec-Fetch-Site": "cross-site"
            }
        });
        expect(response.status).toBe(403);
    });

    it("rejects a foreign same-site origin even with the custom header", async () => {
        const response = await fetch(origin + "/api/logout", {
            method: "DELETE",
            headers: {"X-Requested-With": "KeyboardTrainer", "Origin": "https://other.example.com", "Sec-Fetch-Site": "same-site"}
        });
        expect(response.status).toBe(403);
    });

    it("rejects an unknown recovery token before hashing", async () => {
        execute.mockResolvedValueOnce([[]]);
        const response = await fetch(origin + "/api/recover/changepassword", {
            method: "POST",
            headers: {"Content-Type": "application/json", "X-Requested-With": "KeyboardTrainer", "Cookie": "kt_recovery_verified=" + "a".repeat(64)},
            body: JSON.stringify({password: "a long new password"})
        });
        expect(response.status).toBe(401);
    });

    it("rejects invalid registration payload", async () => {
        const response = await fetch(origin + "/api/register", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-Requested-With": "KeyboardTrainer"
            },
            body: JSON.stringify({email: "invalid"})
        });
        expect(response.status).toBe(400);
    });

    it("returns JSON for unknown API routes", async () => {
        const response = await fetch(origin + "/api/nonexistent");
        expect(response.status).toBe(404);
        expect(await response.json()).toEqual({message: "API route not found"});
    });

    it.each([1, 2, 3, 4, 5])("returns %i generated sentences", async count => {
        const response = await fetch(origin + "/api/texts/random?numberSequences=" + count);
        expect(response.status).toBe(200);
        const {text} = await response.json() as { text: string };
        expect(text.match(/\./g)).toHaveLength(count);
        expect(text.trim()).toBe(text);
    });

    it("defaults to two generated sentences", async () => {
        const response = await fetch(origin + "/api/texts/random");
        expect(response.status).toBe(200);
        const {text} = await response.json() as { text: string };
        expect(text.match(/\./g)).toHaveLength(2);
    });

    it("rejects out-of-range text length parameters", async () => {
        const response = await fetch(origin + "/api/texts/random?numberSequences=0");
        expect(response.status).toBe(400);
    });
});
