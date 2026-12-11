# Production hardening prompt

```text
Harden the Lyrista worker proxy for a public deployment.

Current state: route allowlist + session/guest job ownership in /api/worker/[...path].

Add, in order:
1. SSRF: validate URL import targets against a public-IP allowlist, re-validate after every
   redirect, cap download size, enforce timeouts and quotas. Reject private/link-local ranges.
2. Rate limits per session and per API key (token bucket), with 429 + Retry-After.
3. Per-key scopes (separation:midi:stt:render) and per-key usage counters.
4. Server-side export queue for projects too large for browser memory.
5. Encrypted provider secret storage for signed-in users (BYOK), replacing client-side storage.
6. Structured logging without PII; never log provider keys.
Do not bypass upstream access restrictions, and never ask public users for exported browser cookies.
```
