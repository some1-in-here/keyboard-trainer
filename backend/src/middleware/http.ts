import {config} from "../config/env.js";
import type {NextFunction, Request, Response} from "express";
import {ZodError} from "zod";

export class HttpError extends Error {
    constructor(public status: number, message: string) {
        super(message);
    }
}

export function csrf(req: Request, res: Response, next: NextFunction): void {
    if (["GET", "HEAD", "OPTIONS"].includes(req.method)) {
        next();
        return;
    }
    // A custom non-simple header is required; no CORS is enabled. Cross-site forms cannot send it.
    const origin = req.get("Origin");
    const allowed = config.NODE_ENV === "development"
        ? [config.APP_ORIGIN, "http://localhost:4321", "http://127.0.0.1:4321"]
        : [config.APP_ORIGIN];
    if ((origin !== undefined && !allowed.includes(origin)) || req.get("X-Requested-With") !== "KeyboardTrainer" || req.get("Sec-Fetch-Site") === "cross-site") {
        res.status(403).json({message: "Invalid request origin"});
        return;
    }
    next();
}

export function errors(error: unknown, _req: Request, res: Response, next: NextFunction): void {
    if (res.headersSent) {
        next(error);
        return;
    }
    if (error instanceof ZodError) {
        res.status(400).json({message: "Invalid input"});
        return;
    }
    if (error instanceof HttpError) {
        res.status(error.status).json({message: error.message});
        return;
    }
    if (typeof error === "object" && error !== null && "code" in error && error.code === "ER_DUP_ENTRY") {
        res.status(409).json({message: "Email already exists"});
        return;
    }
    if (error instanceof SyntaxError && "status" in error && error.status === 400) {
        res.status(400).json({message: "Invalid JSON"});
        return;
    }
    if (error instanceof Error && /Queue limit reached|No connections available/.test(error.message)) {
        res.status(503).json({message: "Server busy"});
        return;
    }
    if (typeof error === "object" && error !== null && "status" in error && error.status === 413) {
        res.status(413).json({message: "Request too large"});
        return;
    }
    console.error("Request failed");
    res.status(500).json({message: "Internal server error"});
}
