import { buildApp } from "../dist/server/app.js";

// Mirror startup in src/server/main.ts, but pin a fresh SQLite DB per process.
const app = buildApp({ dbPath: ":memory:" });
process.once("SIGTERM", async () => {
	await app.close();
});

await app.listen({
	host: process.env.HOST,
	port: Number(process.env.PORT),
});
