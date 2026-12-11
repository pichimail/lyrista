# Licenses

Lyrista's own code is MIT. Everything it runs is open source; versions are pinned in `worker/requirements.txt`, `worker/Dockerfile` and `package-lock.json`.

## Models

| Model | Author | License | Notes |
| --- | --- | --- | --- |
| Demucs v4 (`htdemucs`, `htdemucs_ft`, `htdemucs_6s`) | Meta AI (facebookresearch/demucs) | MIT | Code and pretrained weights |
| Basic Pitch (ICASSP 2022) | Spotify | Apache-2.0 | Code and model |

## Worker (Python)

| Package | Version | License |
| --- | --- | --- |
| torch | 2.3.1 | BSD-3-Clause |
| torchaudio | 2.3.1 | BSD-2-Clause |
| demucs | 4.0.1 | MIT |
| basic-pitch | 0.4.0 | Apache-2.0 |
| tflite-runtime | 2.14.0 | Apache-2.0 |
| librosa | 0.10.2.post1 | ISC |
| numpy | 1.26.4 | BSD-3-Clause |
| pretty_midi | 0.2.10 | MIT |
| soundfile | 0.12.1 | BSD-3-Clause |
| fastapi | 0.115.6 | MIT |
| starlette | 0.41.x | BSD-3-Clause |
| uvicorn | 0.32.1 | BSD-3-Clause |
| python-multipart | 0.0.20 | Apache-2.0 |
| rq | 2.1.0 | BSD-2-Clause |
| redis (client) | 5.2.1 | MIT |
| yt-dlp | 2026.10.21 | Unlicense |
| faster-whisper + Whisper weights | 1.2.1 | MIT |
| deno | 2.9.9 | MIT |
| LRCLIB | — | Open data, no key |
| imageio-ffmpeg | 0.6.0 | BSD-2-Clause (bundled ffmpeg: GPL) |

## Binaries and services

| Component | License |
| --- | --- |
| ffmpeg 7.1 (`mwader/static-ffmpeg`) | GPL-2.0-or-later (static build with GPL codecs) |
| Valkey 8 (Redis-compatible queue server) | BSD-3-Clause — chosen over Redis 7.4+, which is not OSI-licensed |
| PostgreSQL 16 | PostgreSQL License |
| libsndfile | LGPL-2.1 |

## Web (Node)

| Package | License |
| --- | --- |
| next, react, react-dom | MIT |
| drizzle-orm, drizzle-kit | Apache-2.0 |
| pg | MIT |
| tailwindcss | MIT |
| radix-ui | MIT |
| react-resizable-panels | MIT |
| wavesurfer.js | BSD-3-Clause |
| tone, @tonejs/midi | MIT |
| lucide-react | ISC |
| zustand | MIT |
| react-hook-form, @hookform/resolvers | MIT |
| zod | MIT |
| @mdx-js/mdx, remark-gfm, rehype-slug, github-slugger, gray-matter | MIT |
| shiki, @shikijs/rehype | MIT |
| pagefind | MIT |
| @fontsource (Instrument Serif, Inter Tight, JetBrains Mono) | fonts: SIL OFL 1.1 |

## Content

- Demo audio: “Amazing Grace”, The United States Air Force Band (Airmen of Note) — public domain (US federal government work), via Wikimedia Commons. Excerpt 1:56–2:26, separated with `htdemucs_ft` in this repo.
- Hero portraits: Pexels License.
- Hero section design: adapted from OriginKit `hero-04` (Ring Gallery).
