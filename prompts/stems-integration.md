# Stems integration prompt

```text
Add stem separation to my app using the Lyrista worker API.

Base: https://YOUR-DEPLOYMENT.example.com/api/worker
Repo: https://github.com/lyrista/lyrista (MIT)

1. POST {base}/jobs — multipart `file` (or `url`), `model` (htdemucs | htdemucs_ft | htdemucs_6s),
   optional two_stems, shifts (1-5), overlap (0.1-0.5), start, end. Returns a 12-hex id.
2. GET {base}/jobs/{id}/events (SSE) for stage/progress/eta/position; fall back to GET /jobs/{id}.
3. When status=done, play {base}/jobs/{id}/stems/{stem}?format=mp3 (HTTP range supported).
4. Per-stem mute/solo/gain client-side; "karaoke" via POST {base}/jobs/{id}/render
   { "stems": {"vocals": -60}, "format": "flac" }.
5. Errors are { error: { code, message } }. Treat SOURCE_RESTRICTED / SOURCE_AUTH_REQUIRED /
   UNSUPPORTED_SOURCE as "upload the file instead".

Use fetch + EventSource only. Keep your own auth, database and UI.
```
