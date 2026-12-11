# Lyrista integration guide

Live browser preview: https://lyrista-lime.vercel.app · Private source: https://github.com/pichimail/lyrista

The Vercel deployment is browser-only. Run `bash scripts/start-local.sh` to start the real CPU worker, Postgres and queue. No hosted inference, GPU, or paid API is required. First build downloads open-source dependencies and weights. The worker stays private to Compose. Generate an account-backed API key in Profile → API & build in the local installation. Keep it server-side; no invented guest API keys are issued.

## Authenticated CPU API

```bash
BASE=http://localhost:3000/api/worker
# Set LYRISTA_KEY securely in your shell; never commit it.
curl -fsS -H "Authorization: Bearer $LYRISTA_KEY" -F file=@song.wav -F model=htdemucs "$BASE/jobs"
# Set ID to the id in the response. Wait until status is done.
curl -fsS -H "Authorization: Bearer $LYRISTA_KEY" "$BASE/jobs/$ID"
curl -fsS -H "Authorization: Bearer $LYRISTA_KEY" -H 'Content-Type: application/json' -d '{"stem":"bass","model":"tiny"}' "$BASE/jobs/$ID/stt"
curl -fsS -H "Authorization: Bearer $LYRISTA_KEY" "$BASE/jobs/$ID/stt/bass.json"
curl -fsS -H "Authorization: Bearer $LYRISTA_KEY" -H 'Content-Type: application/json' -d "{\"job_id\":\"$ID\",\"stem\":\"bass\",\"onset\":0.5,\"frame\":0.3,\"min_note_ms\":58}" "$BASE/midi"
curl -fsS -H "Authorization: Bearer $LYRISTA_KEY" "$BASE/jobs/$ID/midi/bass.mid" -o bass.mid
```

See `/docs/api` and `worker/app/main.py` for supported endpoints, including metadata/art, beats, duplicate, render, ZIP downloads, conversion and word-aligned STT. The browser proxy enforces job ownership for API keys and account/guest sessions. API key CRUD and end-to-end auth remain deployment verification gates. Do not expose this local stack to the public internet without rate limits, quota enforcement, HTTPS and hardened production infrastructure.

## Browser-native functionality

Studio audio and MIDI import, mixing, timeline, DSP, offline WAV rendering and MIDI export do not need the worker. Workspace also includes a lightweight browser-only monophonic pitch detector. It is not Basic Pitch or a polyphonic source separator. Actual Demucs stems, polyphonic MIDI, Whisper and MP3 conversion use the CPU worker.
