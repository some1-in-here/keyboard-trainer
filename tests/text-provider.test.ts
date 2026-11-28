import {afterAll, beforeAll, describe, expect, it, vi} from "vitest";
import express from "express";
import type {Server} from "node:http";
import type {AddressInfo} from "node:net";
import {textRoutes} from "../backend/src/modules/texts/routes";
import type {TextProvider} from "../backend/src/modules/texts/TextProvider";

describe("text provider integration", () => {
    const provider: TextProvider = {
        getText: vi.fn(async () => "Custom provider text."),
    };

    let server: Server;
    let origin: string;

    beforeAll(async () => {
        const app = express();
        app.use("/api", textRoutes(provider));
        server = app.listen(0, "127.0.0.1");
        await new Promise<void>((resolve, reject) => {
            server.once("listening", resolve);
            server.once("error", reject);
        });
        origin = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
    });

    afterAll(async () => {
        if (server) {
            await new Promise<void>((resolve, reject) =>
                server.close(error => error ? reject(error) : resolve())
            );
        }
    });

    it("uses the supplied provider and forwards the requested count", async () => {
        const response = await fetch(origin + "/api/texts/random?numberSequences=3");

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({text: "Custom provider text."});
        expect(provider.getText).toHaveBeenCalledWith({sentenceCount: 3});
    });
});
