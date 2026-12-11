# Lyrista — Advanced frontend + hardened CPU foundation

**Live browser preview:** https://lyrista-lime.vercel.app
**Repository:** https://github.com/pichimail/lyrista (private)

This release candidate uses the supplied archive (4) as the frontend baseline, preserving its original landing hero, typography, theme, navigation, Workspace, Studio, live dashboard components and settings. The existing hardened CPU backend is retained. No paid inference APIs or server GPU are configured.

## Start locally

```bash
bash scripts/start-local.sh
```

Open http://localhost:3000/workspace or http://localhost:3000/studio. Docker downloads free pretrained weights and dependencies on first build. Real Demucs four/six-stem separation, Basic Pitch, faster-whisper, FFmpeg and librosa run on local CPU. Vercel hosts browser editing, bundled original demo and local monophonic MIDI only. The browser does not contain Demucs weights. Do not treat demo stems as AI results.

## Deploy

The included `scripts/publish-main.sh` creates a fresh checkout, applies this package, resolves dependencies, runs a production build, commits, and pushes to main if verification passes. Vercel already tracks this repository. See [deployment notes](VERCEL_PREVIEW.md).

## Known limitations

Original ring and product-tour JPEGs are missing from archive (4). Missing ring images are hidden without replacing them; the original live dashboard components are used when screenshot loads fail. The source design is preserved; pixel-identical artwork restoration requires the original JPEGs. API keys are account-backed; optional BYOK fields do not invoke third-party models or persist credentials. Imported local audio may require relinking after reload. A dependency-installed Next.js build, interactive browser checks, real pretrained model inference and database-backed ownership tests remain release gates.

See [integration guide](INTEGRATIONS.md), [verification report](ADVANCED_MERGE_REPORT.md), and [docs](https://lyrista-lime.vercel.app/docs).

## Persistent accounts and browser processing

The Vercel production deployment uses a dedicated Neon database and private Vercel Blob store. Google OAuth is optional; register the exact redirect URLs in docs/PRODUCTION-INFRA.md. Local audio imports are retained in IndexedDB. The Studio project menu supports explicitly saving and opening cloud snapshots; media is uploaded only on request.

The experimental browser HT-Demucs path uses an integrity-checked ONNX export and ONNX Runtime Web (WASM), with four WAV stems and a local Studio handoff. The first run downloads 166 MB of model weights; processing takes place on the device. The 60-second limit is intentional. Long songs, six stems and polyphonic MIDI still use the CPU worker.
