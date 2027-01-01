# Ten Minutes

<img src="docs/assets/ten-minutes-logo.svg" alt="Ten Minutes logo" width="96" height="96">

Prepare for an appointment in your own words. Write your main concern and
optional supporting notes, review and save them, then export a dated one-page
A4 PDF. You can reopen, copy, or permanently delete an individual note.

**Patient's own notes. Not medical advice.** Ten Minutes does not diagnose,
interpret, or generate health content. It has no AI features, telemetry, or
runtime cloud-service dependency.

Read the [HTML documentation](https://azebro.github.io/ten-minutes/) for
installation, architecture, development guidance, and design references.
The documentation site does not run the application or store appointment notes.

## Quick start

Use Node **24.22.3** and run these commands from the repository root:

```sh
npm ci --ignore-scripts
npm run build
npm start
```

Open <http://localhost:3000> and choose **New appointment**. Save commits your
notes; Review saves changes before showing the revision available for export.
By default, notes are stored in memory and disappear when the server stops.
Use synthetic notes when trying the app.

For persistent storage, set `TM_DB_PATH` to a SQLite file in an existing,
writable directory before starting. `HOST` and `PORT` override the defaults
(`0.0.0.0` and `3000`). For a local-only Node installation, set `HOST=127.0.0.1`.

## Docker

Docker Compose builds the application locally and persists notes in its
`ten-minutes-data` volume:

```sh
docker compose -f deploy/compose.yaml up --build -d
```

Open <http://localhost:3000>. The supplied Compose configuration publishes
only on loopback; it needs no private registry, credentials, or external
network. Stop it with `docker compose -f deploy/compose.yaml down`.
**Do not add `--volumes` unless you intend to erase all saved notes.**

## Privacy and deployment limits

There is **no authentication**. Anyone who can reach the server can read,
edit, copy, and delete notes. Do not expose it directly to the internet or an
untrusted network. Network restrictions, TLS, access control, encrypted
storage, and backup policies are the operator's responsibility.

To use HTTPS, run the app behind a proxy that passes on the original `Host`
header. Otherwise the app refuses to save. Caddy and Traefik pass it on by
default when they forward to the app over plain HTTP. nginx needs this line:

```nginx
proxy_set_header Host $http_host;
```

The address must match exactly. A proxy that adds a port to the header, such as
`notes.example:443`, does not work.

PDFs are rendered on demand rather than stored on the server. Deleting a
note does not remove downloaded PDFs, independent copies, or older backups.
Never put real appointment notes or database files in this repository or
GitHub issues.

The image includes `migrate.sh` and `snapshot.sh` on PATH. With the supplied
Compose deployment, create a consistent snapshot inside the data volume:

```sh
docker compose -f deploy/compose.yaml exec app snapshot.sh /app/data/backup.db
```

Choose a new destination filename for each snapshot. Copy snapshots to
encrypted storage outside the volume and verify restores; no scheduled
backup service is included.

## iPhone app

There is a separate iPhone app in
[`ios/`](https://github.com/azebro/ten-minutes/tree/main/ios). You write what
you want to say on the phone, and read it in large print during the appointment.
There you can tick off your questions and write down what was agreed. A note can
have the date and time of its appointment, and the list shows which appointment
is next. You write your health conditions, medicines and allergies only once,
and every note ends with them. Notes are saved as you type. You can share a note
as plain text, start a new one from it, or delete it. Unless you share them,
notes stay on the phone and in its backups. The web app does not get them. The
app needs iOS 26 and is not in the App Store. [AGENTS.md](AGENTS.md#iphone-app)
explains how to build and test it.

## Development

| Command | Purpose |
| --- | --- |
| `npm run check:repo` | Validate dependency and workflow policy |
| `npm run typecheck` | Check TypeScript |
| `npm run lint` | Check lint and formatting |
| `npm test` | Run unit tests with 80% line and branch coverage thresholds |
| `npm run build` | Build the Fastify server and React client |
| `npm run test:acceptance` | Run browser acceptance tests after building |

Install the browser once with
`npx --no-install playwright install --only-shell chromium` (add
`--with-deps` on Linux). Acceptance suites use isolated loopback servers and
fresh in-memory SQLite databases. See [AGENTS.md](AGENTS.md) for the complete
check sequence and [architecture](docs/architecture/overview.md) for the
project layout.

GitHub Actions runs checks, and builds and tests the Docker image, on
GitHub-hosted runners.
The manually triggered **Mutation report** workflow is informational.
There is no automatic application deployment or dependency on Factory
infrastructure. A separate workflow publishes documentation to GitHub Pages;
see [documentation publishing](docs/publishing.md).

## Contributing and license

Open an issue or pull request at <https://github.com/azebro/ten-minutes>.
Keep changes focused and use synthetic test data.

The project is licensed under [MIT](LICENSE). Bundled Noto Sans fonts retain
their [SIL Open Font License](src/client/public/fonts/noto-sans-2.008/LICENSE);
see [third-party notices](THIRD_PARTY_NOTICES.md).
