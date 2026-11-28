import {Router} from "express";
import type {Pool, RowDataPacket} from "mysql2/promise";
import {z} from "zod";
import {rows, transaction} from "../../database/pool.js";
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
    statistic: z.array(charSchema).min(1).max(1000)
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
    router.post("/statistic", auth, async (req, res) => {
        const data = statisticsSchema.parse(req.body?.statistic), id = userId(res),
            timestamp = String(Date.now());
        await transaction(db, async conn => {
            await conn.execute("INSERT INTO user_statistic_texts(timestamp,user_id,value) VALUES(?,?,?)", [timestamp, id, data.text]);
            for (const c of data.statistic) await conn.execute("INSERT INTO user_statistic_typing(timestamp,user_id,char_value,speed_value,accuracy_value,total_number,count_mistakes) VALUES(?,?,?,?,?,?,?)", [timestamp, id, c.char, c.speed, c.accuracy, c.totalNumber, c.countMistakes]);
        });
        res.status(201).json({message: "Statistics saved"});
    });
    router.get("/statistic", auth, async (req, res) => {
        const which = z.enum(["all", "last"]).parse(req.query.which), id = userId(res);
        const texts = await rows<TextRow>(db, "SELECT timestamp,value FROM user_statistic_texts WHERE user_id=?" + (which === "last" ? " ORDER BY timestamp DESC LIMIT 1" : ""), [id]);
        const data: Record<string, {
            text: string;
            statistic: z.infer<typeof charSchema>[]
        }> = {};
        for (const text of texts) data[text.timestamp] = {
            text: text.value,
            statistic: []
        };
        const chars = which === "last" && texts[0] ? await rows<CharacterRow>(db, "SELECT timestamp,char_value AS `char`,speed_value AS speed,accuracy_value AS accuracy,total_number AS totalNumber,COALESCE(count_mistakes,0) AS countMistakes FROM user_statistic_typing WHERE user_id=? AND timestamp=? ORDER BY char_value", [id, texts[0].timestamp]) : which === "all" ? await rows<CharacterRow>(db, "SELECT timestamp,char_value AS `char`,speed_value AS speed,accuracy_value AS accuracy,total_number AS totalNumber,COALESCE(count_mistakes,0) AS countMistakes FROM user_statistic_typing WHERE user_id=? ORDER BY char_value", [id]) : [];
        for (const row of chars) {
            const {timestamp, ...char} = row;
            data[timestamp]?.statistic.push(char);
        }
        res.json({data});
    });
    router.get("/statistics/summary", auth, async (_req, res) => {
        const [summary] = await rows<SummaryRow>(db, "SELECT AVG(speed_value) AS speed,AVG(accuracy_value) AS accuracy FROM user_statistic_typing WHERE user_id=?", [userId(res)]);
        res.json({
            speed: Math.floor(Number(summary?.speed ?? 0)),
            accuracy: Math.floor(Number(summary?.accuracy ?? 0))
        });
    });
    return router;
}
