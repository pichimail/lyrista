# Backend integration prompt

```text
Integrate the Lyrista worker into my Node/Python backend as a job-processing service.

Base: https://YOUR-DEPLOYMENT.example.com/api/worker
Repo: https://github.com/lyrista/lyrista

- Submit: POST {base}/jobs (multipart) → id. Store the id with my own record.
- Poll: GET {base}/jobs/{id} until status is done/error/cancelled (or consume SSE).
- Fetch: stems, peaks, metadata, art, midi, stt, download.zip.
- Errors: { error: { code, message } } with stable codes. Retry on 429/503, surface 4xx to users.
- Auth: send Authorization: Bearer lyr_… if the deployment sets REQUIRE_API_KEY=true.
- Keep my existing queue: treat Lyrista as an external worker, never import its internals.
```
