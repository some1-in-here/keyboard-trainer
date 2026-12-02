import {config} from "./config/env.js";
import {pool} from "./database/pool.js";
import {createApp} from "./server.js";

try {
    await pool.query("SELECT 1");
    const server = createApp(pool).listen(config.PORT, config.HOST, () => {
        console.log("listening on port " + config.PORT);
        console.log("http://localhost:" + config.PORT);
    });
    for (const signal of ["SIGINT", "SIGTERM"] as const) process.once(signal, () => {
        server.close(() => {
            void pool.end().then(() => process.exit(0));
        });
    });
} catch {
    console.error("Database connection failed. Check configuration and database schema.");
    await pool.end();
    process.exitCode = 1;
}
