import argon2 from "argon2";
import {HttpError} from "../../middleware/http.js";

// Bound native memory/CPU use across all authentication routes in this process.
let active = 0;
async function bounded<T>(action: () => Promise<T>): Promise<T> {
    if (active >= 2) throw new HttpError(503, "Authentication busy; try again");
    active++;
    try { return await action(); }
    finally { active--; }
}

const options = {type: argon2.argon2id, memoryCost: 65536, timeCost: 3, parallelism: 1} as const;
let dummy: string | undefined;
export const hashPassword = (value: string) => bounded(() => argon2.hash(value, options));
export const verifyPassword = (hash: string | undefined, value: string) => bounded(async () => {
    if (!hash) {
        dummy ??= await argon2.hash("not-a-real-user", options);
        await argon2.verify(dummy, value);
        return false;
    }
    return argon2.verify(hash, value);
});
