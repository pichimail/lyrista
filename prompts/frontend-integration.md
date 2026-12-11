# Frontend wiring prompt

```text
Wire the Lyrista worker into my existing React/Next.js app without touching my auth, database or UI.

Base: https://YOUR-DEPLOYMENT.example.com/api/worker
Repo: https://github.com/lyrista/lyrista

- One client module: createJob(file|url, model, opts) with XHR upload progress, subscribeJob(id) with
  EventSource + polling fallback, stemUrl/peaksUrl/midiFileUrl/zipUrl helpers.
- Owner binding: after POST /jobs, my backend must record the returned id against my user, because
  Lyrista scopes every job read to the caller's session or guest cookie.
- UI: a compact stem list with mute/solo/gain, a playhead, and shimmer stage text. No fabricated
  waveforms — fetch /jobs/{id}/peaks/{stem}.
```
