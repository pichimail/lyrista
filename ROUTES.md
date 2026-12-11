# Routes

## Pages

| Route | Rendering | Notes |
| --- | --- | --- |
| `/` | static | hero-04 landing: stack strip, how it works, live resizable demo (real Demucs output), pricing teaser, FAQ (FAQPage JSON-LD), CTA |
| `/features` | static | |
| `/pricing` | static | billing toggle, usage calculator (measured CPU RTFs), comparison table |
| `/about` | static | |
| `/contact` | static | react-hook-form + zod + server action, honeypot, success/error states |
| `/blog` | dynamic | `?tag=` filter |
| `/blog/[slug]` | SSG | MDX, reading time, tags |
| `/docs` | static | MDX |
| `/docs/[...slug]` | SSG | sidebar tree, sticky ToC, Shiki + copy, Pagefind search (⌘K) |
| `/changelog` | static | links `/rss.xml` |
| `/login`, `/signup` | static | scrypt + DB sessions; `?next=`, `?plan=` |
| `/terms`, `/privacy`, `/cookies`, `/security` | static | |
| `/status` | dynamic | DB + worker probes, auto-refresh 30 s |
| `/workspace` | client app | upload/URL → Demucs → Basic Pitch; SSE progress |
| `/studio` | client app | Tone.js DAW; `?job=<id>` imports a Workspace job |
| not-found | — | `src/app/not-found.tsx` |

## Files

| Route | |
| --- | --- |
| `/sitemap.xml` | pages, docs, posts |
| `/robots.txt` | disallows `/api/`, `/workspace`, `/studio` |
| `/rss.xml` | changelog + blog |
| `/pagefind/*` | Pagefind index built at runtime from MDX (Node API) |
| `/demo/*` | real stems/peaks/MIDI used by the landing demo |

## API (web)

| Route | Methods | |
| --- | --- | --- |
| `/api/worker/*` | GET, POST, DELETE | streaming proxy to `WORKER_URL` (SSE, range, uploads); 503 `worker_offline` when down |
| `/api/status` | GET | DB + worker summary (footer pill) |
| `/api/me/jobs` | GET, POST, DELETE | account job history (401 when logged out) |
| `/api/health` | GET | platform health check |

## API (worker) — see `/docs/api`

`GET /health` · `POST /jobs` · `GET /jobs/{id}` (JSON or SSE) · `GET /jobs/{id}/events` · `GET /jobs/{id}/stems/{stem}` · `GET /jobs/{id}/peaks/{name}` · `GET /jobs/{id}/mix` · `GET /jobs/{id}/download.zip` · `POST /midi` · `GET /jobs/{id}/midi/{stem}.mid` · `POST /jobs/{id}/retry` · `DELETE /jobs/{id}` · `POST /convert` · OpenAPI at `/docs`.

## Redirects

`/legal/*` → `/terms|/privacy|/cookies` · `/listen` → `/studio` · retired discovery routes → `/`.

## 2.1 additions

- `GET/POST/DELETE /api/keys` — account-backed `lyr_` API keys (sha256 at rest).
- `POST /api/worker/lyrics/transcribe` — faster-whisper word-timestamped lyrics.
- `POST /api/worker/metadata` — mutagen tags, album art, embedded lyrics.
- `POST /api/worker/convert` now accepts `format=mp3|flac` and `bitrate`.
- Marketing: `/docs/integrations`; landing live Workspace + Studio dashboards; user avatar menu → settings (profile, accent themes, reduced-motion, 100–200% amplifier, BYOK, API & build).
- Repo docs: `INTEGRATIONS.md`, `PROMPTS.md`, `prompts/one-shot-build.md`, `prompts/backend-integration.md`.
