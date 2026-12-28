import { buildApp } from "./app.js";
import { dataDirectory } from "./db.js";

// TM-10: production mounts the data volume at /data; the server picks
// TM_DB_PATH, else the volume database, else memory (read-only preview).
const app = buildApp({
	dbPath: process.env.TM_DB_PATH,
	dataDir: dataDirectory,
});
await app.listen({
	port: Number(process.env.PORT ?? 3000),
	host: process.env.HOST ?? "0.0.0.0",
});
