# API authentication & authorisation

## Browser sessions (signed in)
`lyrista_session` httpOnly cookie → `sessions` row (sha256 of token). Job ownership in `user_jobs`.

## Guest sessions
`lyrista_guest` httpOnly cookie (opaque random, 365 days) → `guest_jobs` row. Created on first job
creation. No account, no email, nothing else stored.

## Personal API keys
`POST /api/me/keys` (signed in) → `lyr_…` shown once. Stored as sha256 + 12-char prefix + last-used.
`POST /api/keys/verify { "key": "…" }` → `{ valid, owner }` for integrators.
`DELETE /api/me/keys?id=…` revokes.
Set `REQUIRE_API_KEY=true` to require `Authorization: Bearer lyr_…` on `/api/worker/*`.

## What is enforced
| Operation | Enforced by |
| --- | --- |
| Reach a worker endpoint | route allowlist in the proxy |
| Read/download/stream/delete a job | session or guest ownership |
| Create a job | open (registration happens on the response) |
| Health / OpenAPI / convert | open (read-only or stateless) |

## What is NOT enforced
- SSRF validation on URL import (see `PRODUCTION_AUDIT.md`).
- Per-key rate limits or scopes (keys are all-or-nothing).
