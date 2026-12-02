import dotenv from "dotenv";
import {z} from "zod";

dotenv.config({quiet: true});
export const config = z.object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    HOST: z.string().default("127.0.0.1"),
    TRUST_PROXY: z.string().default("loopback"),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    APP_ORIGIN: z.url().default("http://localhost:5000"),
    DB_HOST: z.string().default("localhost"),
    DB_PORT: z.coerce.number().int().default(3306),
    DB_USER: z.string().default("keyboard_trainer"),
    DB_PASSWORD: z.string().default(""),
    DB_DATABASE: z.string().default("keyboard_trainer"),
    EMAIL_ADDRESS: z.string().optional(),
    EMAIL_PASSWORD: z.string().optional(),
    SMTP_HOST: z.string().default("smtp.gmail.com"),
    SMTP_PORT: z.coerce.number().default(465)
}).parse(process.env);
const origin = new URL(config.APP_ORIGIN);
if (origin.origin !== config.APP_ORIGIN) throw new Error("APP_ORIGIN must be an origin without a trailing slash");
if (config.NODE_ENV === "production" && (!config.DB_PASSWORD || origin.protocol !== "https:")) throw new Error("Production requires a DB password and HTTPS APP_ORIGIN");

if (["true", "*", "0.0.0.0/0", "::/0"].includes(config.TRUST_PROXY.trim())) throw new Error("Specify a trusted proxy address or subnet, not all proxies");
