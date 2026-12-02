import nodemailer from "nodemailer";
import rateLimit from "express-rate-limit";
import {config} from "../../config/env.js";
import {HttpError} from "../../middleware/http.js";

export function requireMail() {
    if (!config.EMAIL_ADDRESS || !config.EMAIL_PASSWORD) throw new HttpError(503, "Email service is not configured");
}
const transport = nodemailer.createTransport({
    host: config.SMTP_HOST, port: config.SMTP_PORT, secure: config.SMTP_PORT === 465,
    requireTLS: config.SMTP_PORT !== 465,
    auth: {user: config.EMAIL_ADDRESS, pass: config.EMAIL_PASSWORD},
    connectionTimeout: 5000, greetingTimeout: 5000, socketTimeout: 10000
});

// Single-process limits. The global limiter bounds map growth and outgoing mail.
export const mailLimit = rateLimit({
    windowMs: 60 * 60 * 1000, limit: 60, keyGenerator: () => "mail",
    standardHeaders: "draft-8", legacyHeaders: false
});
const history = new Map<string, number[]>();
export function allowMail(address: string): boolean {
    const now = Date.now(), cutoff = now - 3_600_000;
    for (const [key, values] of history) if (values.every(value => value <= cutoff)) history.delete(key);
    const values = (history.get(address) ?? []).filter(value => value > cutoff);
    if (values.length >= 5 || (values.length && now - values[values.length - 1] < 60_000)) return false;
    if (history.size >= 1000 && !history.has(address)) return false;
    history.set(address, [...values, now]);
    return true;
}

let active = 0;
export function sendMail(to: string, subject: string, text: string): void {
    // No unbounded queue and no SMTP timing signal in the HTTP response.
    if (active >= 2) { console.error("Email service busy"); return; }
    active++;
    void transport.sendMail({from: config.EMAIL_ADDRESS, to, subject, text})
        .catch(() => console.error("Email delivery failed"))
        .finally(() => { active--; });
}
