# Lyrics / STT integration prompt

```text
Add lyrics and pronunciation timing to my app using Lyrista.

Base: https://YOUR-DEPLOYMENT.example.com/api/worker
Repo: https://github.com/lyrista/lyrista

- POST {base}/lyrics { job_id } (or artist/title/duration) → synced LRC + plain text from LRCLIB.
- POST {base}/jobs/{id}/stt { stem: "vocals", model: "tiny" } → segments + per-word start/end/probability.
- GET {base}/jobs/{id}/stt/{stem}.lrc and .json for the files.
- Render line-synced lyrics; highlight the current word from the STT timings.
Word-level only — do not claim phoneme precision. Never fabricate missing lyrics.
```
