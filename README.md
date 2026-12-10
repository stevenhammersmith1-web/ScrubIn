# Scrub In

Offline-capable study app for PA students on a 4-week General Surgery rotation: daily curriculum,
PANCE-style questions mapped to the 2025 NCCPA blueprint, and mock oral exams. Static site; no login,
no backend, no AI calls. See [CLAUDE.md](CLAUDE.md) for the full spec.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Local dev server |
| `npm run validate` | Schema and cross-reference checks on `/content` |
| `npm run coverage` | Blueprint coverage report → `reports/coverage.md` |
| `npm run verification` | Unverified-content report → `reports/verification.md` |
| `npm test` | Unit tests |
| `npm run build` | validate + coverage + typecheck + production build → `dist/` |
| `npm run build:single` | One self-contained HTML file → `dist-single/index.html` |

Pushing to `main` deploys to GitHub Pages via `.github/workflows/deploy.yml`
(in the repo settings, set Pages → Source to "GitHub Actions").

**Educational use only.** Not clinical decision support.
