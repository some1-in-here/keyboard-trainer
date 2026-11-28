import express from "express";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import type {Pool} from "mysql2/promise";
import {fileURLToPath} from "node:url";
import {join} from "node:path";
import {authRoutes} from "./modules/auth/routes.js";
import {recoveryRoutes} from "./modules/auth/recovery.js";
import {statisticsRoutes} from "./modules/statistics/routes.js";
import {textRoutes} from "./modules/texts/routes.js";
import type {TextProvider} from "./modules/texts/TextProvider.js";
import {
    LoremIpsumTextProvider
} from "./modules/texts/providers/LoremIpsumTextProvider.js";
import {csrf, errors} from "./middleware/http.js";

export function createApp(db: Pool, frontendDir = fileURLToPath(new URL("../../frontend/dist/", import.meta.url)), textProvider: TextProvider = new LoremIpsumTextProvider()) {
    const app = express();
    app.disable("x-powered-by");
    app.use(helmet({
        contentSecurityPolicy: {
            directives: {
                defaultSrc: ["'self'"],
                scriptSrc: ["'self'"],
                styleSrc: ["'self'", "'unsafe-inline'"],
                imgSrc: ["'self'", "data:", "https://i.giphy.com"],
                objectSrc: ["'self'"],
                upgradeInsecureRequests: null
            }
        }
    }));
    app.use(express.json({limit: "256kb"}));
    app.use(cookieParser());
    app.use("/api", (_req, res, next) => {
        res.set("Cache-Control", "no-store");
        next();
    }, csrf, authRoutes(db), recoveryRoutes(db), statisticsRoutes(db), textRoutes(textProvider));
    app.use("/api", (_req, res) => {
        res.status(404).json({message: "API route not found"});
    });
    app.use(express.static(frontendDir, {redirect: false}));
    // Astro directory output: preserve extensionless routes such as /profile/edit.
    app.get(/^(?:\/[a-zA-Z0-9_-]+)+\/?$/, (req, res, next) => {
        const relative = req.path.replace(/^\/+|\/+$/g, "");
        res.sendFile(join(frontendDir, relative, "index.html"), error => {
            if (error) next();
        });
    });
    app.use((_req, res) => {
        res.status(404).sendFile(join(frontendDir, "404.html"), error => {
            if (error && !res.headersSent) res.status(404).send("Not found");
        });
    });
    app.use(errors);
    return app;
}
