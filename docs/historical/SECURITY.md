# Security

## Enforced
- **Route allowlist** on `/api/worker/*`. Unmatched paths return 404 and are never proxied.
- **Job ownership.** Signed-in users via `user_jobs`; guests via an opaque httpOnly cookie mapped in
  `guest_jobs`. Job ids are not capability tokens — guessing one returns 404.
- **Path validation** in the proxy (no `..`, no backslashes, segment length cap).
- **Structured errors only.** Tracebacks, internal URLs and yt-dlp diagnostics never reach the client;
  a catch-all handler on the worker returns `PROCESSING_FAILED`.
- **Account storage.** scrypt password hashing (16-byte salt), session tokens stored as sha256.
- **Secrets at rest.** API keys stored as sha256 with a 12-char prefix; plaintext shown once.
- **Upload caps.** `MAX_UPLOAD_MB` (413), `MAX_DURATION_SECONDS` (truncated and reported).

## Not enforced (be honest before exposing publicly)
- **SSRF.** URL import has no public-address validation, redirect revalidation or download quota.
  A malicious URL could reach internal services. Required before public URL import.
- **Per-key rate limits or scopes.**
- **Cookies on bare `Response`.** Ownership cookies are set through the Next cookie API; verify
  `Set-Cookie` survives any custom reverse proxy.
- **No CSRF token** on the worker proxy (it relies on SameSite=Lax + same-origin).
- **No encryption of provider BYOK secrets** — they are client-side only today.
