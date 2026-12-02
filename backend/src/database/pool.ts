import mysql, {type Pool, type PoolConnection, type RowDataPacket} from "mysql2/promise";
import {config} from "../config/env.js";

export const pool = mysql.createPool({
    host: config.DB_HOST,
    port: config.DB_PORT,
    user: config.DB_USER,
    password: config.DB_PASSWORD,
    database: config.DB_DATABASE,
    connectionLimit: 10,
    queueLimit: 30,
    connectTimeout: 5000,
    charset: "utf8mb4"
});

export async function rows<T extends RowDataPacket>(db: Pool | PoolConnection, sql: string, values: (string | number | null)[] = []): Promise<T[]> {
    const [result] = await db.execute<T[]>(sql, values);
    return result;
}

export async function transaction<T>(db: Pool, action: (conn: PoolConnection) => Promise<T>): Promise<T> {
    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();
        const result = await action(conn);
        await conn.commit();
        return result;
    } catch (error) {
        await conn.rollback();
        throw error;
    } finally {
        conn.release();
    }
}
