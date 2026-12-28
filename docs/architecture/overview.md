# Architecture

Ten Minutes is a single Node 24 process. Fastify serves the React application,
JSON APIs, health and version endpoints, and generated PDFs from one origin.

| Path | Responsibility |
| --- | --- |
| `src/client/` | Appointment editor, review flow, fit feedback, and local assets |
| `src/server/appointments.ts` | Note creation, retrieval, saving, copying, and deletion |
| `src/server/draft.ts` | Input bounds and validation |
| `src/server/pdf.ts` | Shared fit calculation and one-page PDFKit rendering |
| `src/server/db.ts` | Built-in SQLite migrations and consistent snapshots |
| `src/scripts/` | Migration and snapshot command wrappers |
| `tests/unit/`, `tests/acceptance/` | Synthetic API, UI, PDF, and persistence checks |
| `docs/ux/mockups/`, `docs/ux/tokens/` | Visual references used by acceptance tests |

Notes contain six ordered text sections and a revision. Saves are atomic;
PDF export requires the reviewed revision still to be current. Noto Sans
fonts ship locally, and PDFs are generated on demand.

The server uses `TM_DB_PATH` when set, otherwise an existing `/data`
directory, otherwise an in-memory database. The standalone Compose file
sets an explicit path in a node-owned persistent volume at `/app/data`.
Database failures do not fall back to memory.

No authentication is implemented. Restrict network access externally.
The default Compose port binds only to `127.0.0.1`; running Node directly
defaults to `0.0.0.0`. There are no runtime cloud-service calls or telemetry.

This standalone distribution preserves the implemented application and
synthetic acceptance tests. Historical Factory planning documents, private
workflow configuration, and internal approval records are not distributed.
