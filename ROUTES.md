# Routes

## Pages

| Route | Rendering | Notes |
| --- | --- | --- |
| `/` | static | hero-04 landing: stack strip, how it works, live resizable demo (real Demucs output), pricing teaser, FAQ (FAQPage JSON-LD), CTA |
| `/features` | static | spec tables per area, benchmarks, shortcuts |
| `/models` | static | model cards, option tables, benchmarks, papers |
| `/use-cases` | static | six step-by-step workflows |
| `/pricing` | static | billing toggle, usage calculator (measured CPU RTFs), comparison table |
| `/about` | static | |
| `/contact` | static | react-hook-form + zod + server action, honeypot, success/error states |
| `/blog` | dynamic | `?tag=` filter |
| `/blog/[slug]` | SSG | MDX, reading time, tags |
| `/docs` | static | MDX |
| `/docs/[...slug]` | SSG | sidebar tree, sticky ToC, Shiki + copy, Pagefind search (⌘K), integrations prompts | sidebar tree, sticky ToC, Shiki + copy, Pagefind search (⌘K) |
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
| `/api/worker/*` | GET, POST, DELETE | streaming proxy to `WORKER_URL` — **route allowlist + session/guest job ownership** |
| `/api/worker-status` | GET | supervisor state (online / starting / error) + log tail |
| `/api/status` | GET | DB + worker summary (footer pill) |
| `/api/me` | GET | session probe for the header (always 200) |
| `/api/me/keys` | GET, POST, DELETE | personal API keys (sha256 at rest) |
| `/api/keys/verify` | POST | public key check for integrators |
| `/api/me/jobs` | GET, POST, DELETE | account job history (GET is empty when signed out; writes need a session) |
| `/api/health` | GET | platform health check |

## API (worker) — see `/docs/api`

`GET /health` · `POST /jobs` · `GET /jobs/{id}` (JSON or SSE) · `GET /jobs/{id}/events` · `GET /jobs/{id}/stems/{stem}` · `GET /jobs/{id}/peaks/{name}` · `GET /jobs/{id}/beats` · `GET /jobs/{id}/mix` · `POST /jobs/{id}/render` · `GET /jobs/{id}/download.zip` · `POST /midi` · `GET /jobs/{id}/midi/{stem}.mid` · `POST /jobs/{id}/retry` · `POST /jobs/{id}/duplicate` · `DELETE /jobs/{id}` · `POST /convert` · `GET /jobs/{id}/metadata` · `GET /jobs/{id}/art` · `POST /lyrics` · `POST /jobs/{id}/stt` · `GET /jobs/{id}/stt/{name}` · OpenAPI at `/docs`.

## Redirects

`/legal/*` → `/terms|/privacy|/cookies` · `/listen` → `/studio` · retired discovery routes → `/`.
