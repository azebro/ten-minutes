import { readFileSync, statSync } from "node:fs";
import { join, posix } from "node:path";
import { fileURLToPath } from "node:url";
import fastifyStatic from "@fastify/static";
import Fastify from "fastify";
import { registerAppointments } from "./appointments.js";
import { databaseFile } from "./db.js";
import { jsonLimit } from "./draft.js";
import { pdfService } from "./pdf.js";

const { name, version } = JSON.parse(
	readFileSync(new URL("../../package.json", import.meta.url), "utf8"),
);

function isApiPath(pathname: string) {
	return pathname === "/api" || pathname.startsWith("/api/");
}

// TM-10 AC (b): an explicit path wins; otherwise an existing data directory
// holds the production database (the Foreman mounts the volume at /data); a
// missing one (read-only preview) keeps the in-memory default. An existing
// directory that cannot hold the database fails loudly in registerAppointments
// - it never falls back to memory.
function selectDatabasePath(
	dbPath: string | undefined,
	dataDir: string | undefined,
): string {
	if (dbPath !== undefined && dbPath !== "") return dbPath;
	if (
		dataDir !== undefined &&
		statSync(dataDir, { throwIfNoEntry: false })?.isDirectory()
	)
		return join(dataDir, databaseFile);
	return ":memory:";
}

export function buildApp({
	clientDistDir = fileURLToPath(new URL("../client/", import.meta.url)),
	fontsDir = join(clientDistDir, "fonts", "noto-sans-2.008"),
	dbPath,
	dataDir,
}: {
	clientDistDir?: string;
	fontsDir?: string;
	dbPath?: string;
	dataDir?: string;
} = {}) {
	const app = Fastify({
		bodyLimit: jsonLimit,
		// Browsers hold unused connections open, which would stall a shutdown.
		forceCloseConnections: true,
	});
	const pdf = pdfService(fontsDir);

	app.addHook("onRequest", async (request, reply) => {
		reply
			.header(
				"Content-Security-Policy",
				"default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
			)
			.header("X-Content-Type-Options", "nosniff")
			.header("Referrer-Policy", "no-referrer");
		if (isApiPath(request.url.split("?", 1)[0]))
			reply.header("Cache-Control", "no-store");
	});
	app.setErrorHandler((error, _request, reply) => {
		const status = (error as { statusCode?: number }).statusCode ?? 500;
		reply.code(status).send({
			error:
				status < 500
					? "Request could not be accepted."
					: "Request could not be completed.",
		});
	});
	registerAppointments(app, selectDatabasePath(dbPath, dataDir), pdf);

	app.get("/health", async () => ({ status: "ok" }));
	app.get("/version", async () => ({
		name: process.env.APP_NAME || name,
		version,
	}));
	app.register(fastifyStatic, {
		root: clientDistDir,
		allowedPath: (pathname) => !isApiPath(pathname),
	});

	app.setNotFoundHandler(async (request, reply) => {
		let pathname: string;
		try {
			pathname = decodeURIComponent(request.url.split("?", 1)[0]);
		} catch {
			return reply.code(400).send({ error: "Bad Request" });
		}
		if (
			(request.method === "GET" || request.method === "HEAD") &&
			!isApiPath(pathname) &&
			!posix.extname(pathname)
		) {
			return reply.sendFile("index.html");
		}

		return reply.code(404).send({ error: "Not Found" });
	});

	return app;
}
