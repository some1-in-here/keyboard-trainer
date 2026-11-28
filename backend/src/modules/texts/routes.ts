import {Router} from "express";
import {z} from "zod";
import rateLimit from "express-rate-limit";
import type {TextProvider} from "./TextProvider.js";

export function textRoutes(provider: TextProvider) {
    const router = Router();

    router.get("/texts/random", rateLimit({
        windowMs: 60000,
        limit: 60
    }), async (req, res) => {
        const sentenceCount = z.coerce.number().int().min(1).max(5).default(2).parse(req.query.numberSequences);
        const text = await provider.getText({sentenceCount});
        res.json({text});
    });

    return router;
}
