import { randomUUID } from "node:crypto";
import { accessSync, constants } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { FastifyInstance, FastifyReply } from "fastify";
import { migrateDatabase } from "./db.js";
import { type Draft, emptySections, validSections } from "./draft.js";
import type { pdfService } from "./pdf.js";

type StoredDraft = { revision: number; sections: string[] };
const base = "/api/appointments";
const stale =
	"This review is out of date. Review the latest version before creating the PDF.";
const notFound = { error: "Draft not found." };
const limitReached = { error: "Draft limit reached. Try again later." };

export function registerAppointments(
	app: FastifyInstance,
	dbPath: string,
	pdf: ReturnType<typeof pdfService>,
) {
	const db = new DatabaseSync(dbPath);
	// ADR-0001 §3/§11: confirmed deletes must not leave note text in free
	// database pages, so zero freed content on this connection.
	db.exec("PRAGMA secure_delete = ON;");
	app.addHook("onClose", () => db.close());
	// Startup shares the deploy migrator: schema v1 baseline, keyed on
	// PRAGMA user_version, transactional (TM-08 AC (e)).
	migrateDatabase(db);
	if (dbPath !== ":memory:") {
		// TM-10 AC (b): a file database that cannot be written must fail loudly
		// at startup, never at the first save. SQLite opens an existing
		// write-protected file read-only without complaint (and taking the
		// write lock still succeeds), so probe both: the directory must be
		// writable for the journal, and a real write must be possible. The
		// probe write rolls back, leaving the database unchanged (TM-08
		// AC (e)); "_tm_write_probe" is a reserved table name.
		try {
			accessSync(dirname(dbPath), constants.W_OK);
			db.exec("BEGIN IMMEDIATE; CREATE TABLE _tm_write_probe(x); ROLLBACK;");
		} catch (error) {
			db.close();
			throw new Error(
				`Cannot write the SQLite database at ${dbPath}: ${
					error instanceof Error ? error.message : String(error)
				}`,
				{ cause: error },
			);
		}
	}
	const select = db.prepare(
		"SELECT revision, s1, s2, s3, s4, s5, s6 FROM appointments WHERE id = ?",
	);
	const list = db.prepare(`
		SELECT id, created_at AS createdAt FROM appointments ORDER BY created_at DESC, rowid DESC
	`);
	const update = db.prepare(`
		UPDATE appointments SET s1=?, s2=?, s3=?, s4=?, s5=?, s6=?, updated_at=?,
			revision=revision+1 WHERE id=? RETURNING revision
	`);
	const active = db.prepare("SELECT count(*) AS count FROM appointments");
	const insert = db.prepare(
		`INSERT INTO appointments (id, created_at, updated_at, s1, s2, s3, s4, s5, s6)
		 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
	);
	const remove = db.prepare("DELETE FROM appointments WHERE id = ?");

	function get(id: string): StoredDraft | undefined {
		const row = select.get(id);
		if (!row) return;
		const { revision, s1, s2, s3, s4, s5, s6 } = row;
		// SQLite rows have no static type; the schema and single write path fix these columns.
		return {
			revision: revision as number,
			sections: [s1, s2, s3, s4, s5, s6] as string[],
		};
	}

	function createDraft(sourceId?: string): Draft | "missing" | "limited" {
		const now = new Date();
		db.exec("BEGIN IMMEDIATE");
		try {
			const sections =
				sourceId === undefined ? emptySections() : get(sourceId)?.sections;
			if (!sections) {
				db.exec("ROLLBACK");
				return "missing";
			}
			// PRD v1.1 C-9: only the 200-active cap bounds creation; the
			// per-10-minute creation quota is removed.
			if (Number(active.get()?.count) >= 200) {
				db.exec("ROLLBACK");
				return "limited";
			}
			const id = randomUUID();
			const { fits, issues } = pdf.layout(sections);
			insert.run(id, now.toISOString(), now.toISOString(), ...sections);
			db.exec("COMMIT");
			return { id, sections, revision: 0, fit: { fits, issues } };
		} catch (error) {
			db.exec("ROLLBACK");
			throw error;
		}
	}

	// Only a confirmed delete removes an active row; preserved backup copies
	// live outside this database (Ops proof).
	// PRD v1.1 C-9: the per-10-minute delete quota is removed, so a delete is
	// never refused with a limit (429).
	function deleteDraft(id: string): "missing" | true {
		db.exec("BEGIN IMMEDIATE");
		try {
			if (!remove.run(id).changes) {
				db.exec("ROLLBACK");
				return "missing";
			}
			db.exec("COMMIT");
			return true;
		} catch (error) {
			db.exec("ROLLBACK");
			throw error;
		}
	}

	function sendCreated(reply: FastifyReply, sourceId?: string) {
		const result = createDraft(sourceId);
		if (result === "missing") return reply.code(404).send(notFound);
		if (result === "limited") return reply.code(429).send(limitReached);
		return reply.code(201).send(result);
	}

	app.register(async (api) => {
		api.addHook("onRequest", async (request, reply) => {
			if (request.method === "GET" || request.method === "HEAD") return;
			// Behind an HTTPS proxy the browser's origin is https, but this
			// server still receives plain HTTP, so either scheme can be its own.
			const own = [`http://${request.host}`, `https://${request.host}`];
			if (!own.includes(request.headers.origin ?? "")) {
				return reply
					.code(403)
					.send({ error: "Use the app from its own origin." });
			}
			if (
				request.headers["content-type"]
					?.split(";", 1)[0]
					.trim()
					.toLowerCase() !== "application/json"
			) {
				return reply.code(415).send({ error: "Expected application/json." });
			}
		});
		api.get(base, async () => list.all());
		api.post(base, async (_request, reply) => sendCreated(reply));

		type Id = { id: string };
		type Edit = { sections?: unknown; clientSeq?: unknown };
		api.post<{ Params: Id }>(
			`${base}/:id/copy`,
			async ({ params: { id } }, reply) => sendCreated(reply, id),
		);
		api.get<{ Params: Id }>(
			`${base}/:id`,
			async ({ params: { id } }, reply) => {
				const draft = get(id);
				if (!draft) return reply.code(404).send(notFound);
				const { fits, issues } = pdf.layout(draft.sections);
				return { id, ...draft, fit: { fits, issues } };
			},
		);
		api.put<{ Params: Id; Body: Edit }>(
			`${base}/:id`,
			async (request, reply) => {
				const { sections, clientSeq } = request.body ?? {};
				if (!validSections(sections) || !sequence(clientSeq))
					return invalidEdit(reply);
				const { fits, issues } = pdf.layout(sections);
				const saved = update.get(
					...sections,
					new Date().toISOString(),
					request.params.id,
				);
				if (!saved) return reply.code(404).send(notFound);
				return { revision: saved.revision, clientSeq, fit: { fits, issues } };
			},
		);
		api.delete<{ Params: Id }>(
			`${base}/:id`,
			async ({ params: { id } }, reply) => {
				const result = deleteDraft(id);
				if (result === "missing") return reply.code(404).send(notFound);
				return reply.code(204).send();
			},
		);
		api.post<{ Body: Edit }>("/api/fit", async (request, reply) => {
			const { sections, clientSeq } = request.body ?? {};
			if (!validSections(sections) || !sequence(clientSeq))
				return invalidEdit(reply);
			const { fits, issues } = pdf.layout(sections);
			return { clientSeq, fit: { fits, issues } };
		});
		api.post<{ Params: Id; Body: { revision?: unknown } }>(
			`${base}/:id/pdf`,
			async (request, reply) => {
				const revision = request.body?.revision;
				if (!sequence(revision))
					return reply.code(400).send({ error: "Review a saved draft first." });
				const draft = get(request.params.id);
				if (!draft) return reply.code(404).send(notFound);
				if (draft.revision !== revision)
					return reply.code(409).send({ error: stale });
				const layout = pdf.layout(draft.sections);
				if (!layout.fits)
					return reply.code(422).send({ error: layout.issues.join(" ") });
				const bytes = await pdf.render(layout.lines, new Date());
				if (select.get(request.params.id)?.revision !== revision) {
					return reply.code(409).send({ error: stale });
				}
				return reply
					.type("application/pdf")
					.header(
						"Content-Disposition",
						'attachment; filename="appointment-notes.pdf"',
					)
					.send(bytes);
			},
		);
	});
}

function sequence(value: unknown): value is number {
	return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function invalidEdit(reply: FastifyReply) {
	return reply.code(400).send({
		error:
			"Expected six sections within the draft size limits and a valid edit sequence.",
	});
}
