# Documentation publishing

The public documentation is hosted at <https://azebro.github.io/ten-minutes/>.
GitHub Pages serves static HTML only; it does not host the Fastify server,
SQLite database, or PDF generation.

## Sources and build

The **Documentation** workflow builds Jekyll on a standard GitHub-hosted runner.
It stages only the README (as the homepage), `AGENTS.md`, the changelog,
licenses and notices, and `docs/`. Application code, databases, and build
output are not included. Existing Markdown remains the source of truth.

`docs/_config.yml` supplies the layout, navigation, and `/ten-minutes` base path.
`docs/_layouts/default.html` and `docs/assets/site.css` provide a responsive
layout without scripts, analytics, or external fonts. Jekyll converts relative
Markdown links into links to the generated HTML pages.

Pull requests build the documentation without deploying it. Changes merged
to `main` publish automatically; the workflow can also be started manually
from `main`. In repository **Settings > Pages**, the source must be
**GitHub Actions**. Deployment uses the built-in GitHub token, not a separate
credential.

## Making changes

Edit the README or the relevant Markdown file, and open a focused pull request.
Use relative links between documents and images. Use Jekyll's `relative_url`
filter for links in layouts so that project-site paths remain correct.

Keep mockups synthetic. Never add real appointment notes, database files,
downloaded PDFs, or credentials to documentation or workflow artifacts.
