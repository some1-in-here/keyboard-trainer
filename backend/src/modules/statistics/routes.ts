import rateLimit from "express-rate-limit";
import type {Request, Response} from "express";
import {Router} from "express";
import type {Pool, RowDataPacket} from "mysql2/promise";
import {z} from "zod";
import {rows, transaction} from "../../database/pool.js";
import {HttpError} from "../../middleware/http.js";
import {requireUser, userId} from "../auth/session.js";

const charSchema = z.object({
    char: z.string().min(1).max(10),
    speed: z.number().int().min(0).max(100000),
    accuracy: z.number().int().min(0).max(100),
    totalNumber: z.number().int().positive().max(100000),
    countMistakes: z.number().int().nonnegative()
}).refine(value => value.countMistakes <= value.totalNumber);
export const statisticsSchema = z.object({
    text: z.string().min(1).max(10000),
    statistic: z.array(charSchema).min(1).max(256).refine(values => new Set(values.map(value => value.char)).size === values.length, "Duplicate character statistics")
});

interface TextRow extends RowDataPacket {
    timestamp: string;
    value: string
}

interface CharacterRow extends RowDataPacket {
    timestamp: string;
    char: string;
    speed: number;
    accuracy: number;
    totalNumber: number;
    countMistakes: number
}

interface SummaryRow extends RowDataPacket {
    speed: number | null;
    accuracy: number | null
}

export function statisticsRoutes(db: Pool) {
    const router = Router(), auth = requireUser(db);
    const perUser = (limit: number) => rateLimit({
        windowMs: 60_000, limit, keyGenerator: (_req: Request, res: Response) => String(userId(res)),
        standardHeaders: "draft-8", legacyHeaders: false
    });
    router.post("/statistic", auth, perUser(6), async (req, res) => {
        const data = statisticsSchema.parse(req.body?.statistic), id = userId(res);
        await transaction(db, async conn => {
            // Serialize writes for this account, including quota enforcement.
            const [user] = await rows<RowDataPacket>(conn, "SELECT id FROM user WHERE id=? FOR UPDATE", [id]);
            if (!user) throw new HttpError(401, "Sign in required");
            const [latest] = await rows<TextRow>(conn, "SELECT timestamp FROM user_statistic_texts WHERE user_id=? ORDER BY timestamp DESC LIMIT 1", [id]);
            const timestamp = String(Math.max(Date.now(), Number(latest?.timestamp ?? 0) + 1));
            const [cutoff] = await rows<TextRow>(conn, "SELECT timestamp FROM user_statistic_texts WHERE user_id=? ORDER BY timestamp DESC LIMIT 1 OFFSET 199", [id]);
            if (cutoff) {
                await conn.execute("DELETE FROM user_statistic_typing WHERE user_id=? AND timestamp<=?", [id, cutoff.timestamp]);
                await conn.execute("DELETE FROM user_statistic_texts WHERE user_id=? AND timestamp<=?", [id, cutoff.timestamp]);
            }
            await conn.execute("INSERT INTO user_statistic_texts(timestamp,user_id,value) VALUES(?,?,?)", [timestamp, id, data.text]);
            const placeholders = data.statistic.map(() => "(?,?,?,?,?,?,?)").join(",");
            const values = data.statistic.flatMap(c => [timestamp, id, c.char, c.speed, c.accuracy, c.totalNumber, c.countMistakes]);
            await conn.execute("INSERT INTO user_statistic_typing(timestamp,user_id,char_value,speed_value,accuracy_value,total_number,count_mistakes) VALUES" + placeholders, values);
        });
        res.status(201).json({message: "Statistics saved"});
    });
    router.get("/statistic", auth, perUser(30), async (req, res) => {
        const which = z.enum(["all", "last"]).parse(req.query.which), id = userId(res);
        const before = z.string().regex(/^\d{1,20}$/).optional().parse(req.query.before);
        const limit = which === "last" ? 1 : z.coerce.number().int().min(1).max(20).default(10).parse(req.query.limit);
        const texts = await rows<TextRow>(db, "SELECT timestamp,value FROM user_statistic_texts WHERE user_id=?" + (before ? " AND timestamp<?" : "") + " ORDER BY timestamp DESC LIMIT " + limit, before ? [id, before] : [id]);
        const data: Record<string, {
            text: string;
            statistic: z.infer<typeof charSchema>[]
        }> = {};
        for (const text of texts) data[text.timestamp] = {
            text: text.value,
            statistic: []
        };
        const timestamps = texts.map(text => text.timestamp);
        const chars = timestamps.length ? await rows<CharacterRow>(db, "SELECT timestamp,char_value AS `char`,speed_value AS speed,accuracy_value AS accuracy,total_number AS totalNumber,COALESCE(count_mistakes,0) AS countMistakes FROM user_statistic_typing WHERE user_id=? AND timestamp IN (" + timestamps.map(() => "?").join(",") + ") ORDER BY char_value", [id, ...timestamps]) : [];
        for (const row of chars) {
            const {timestamp, ...char} = row;
            data[timestamp]?.statistic.push(char);
        }
        res.json({data});
    });
    router.get("/statistics/summary", auth, perUser(30), async (_req, res) => {
        const [summary] = await rows<SummaryRow>(db, "SELECT AVG(speed_value) AS speed,AVG(accuracy_value) AS accuracy FROM user_statistic_typing WHERE user_id=? AND timestamp IN (SELECT timestamp FROM (SELECT timestamp FROM user_statistic_texts WHERE user_id=? ORDER BY timestamp DESC LIMIT 200) AS recent)", [userId(res), userId(res)]);
        res.json({
            speed: Math.floor(Number(summary?.speed ?? 0)),
            accuracy: Math.floor(Number(summary?.accuracy ?? 0))
        });
    });
    return router;
}
