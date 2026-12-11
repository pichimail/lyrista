# MIDI integration prompt

```text
Add "transcribe to MIDI" to my DAW/music app using Lyrista.

Base: https://YOUR-DEPLOYMENT.example.com/api/worker
Repo: https://github.com/lyrista/lyrista

- POST {base}/midi { job_id, stem, onset, frame, min_note_ms, pitch_bends } → { notes, seconds, url }.
- GET {base}/jobs/{id}/midi/{stem}.mid for the file.
- Parse with @tonejs/midi (MIT); render on a piano roll; play with Tone.PolySynth.
- Also expose speech: POST {base}/jobs/{id}/stt { stem: "vocals" } → word-timed JSON + .lrc.
Drums are not pitched — do not present pitched drum transcription as reliable.
```
