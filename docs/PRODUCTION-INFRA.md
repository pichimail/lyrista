# Production configuration

- Vercel: https://lyrista-lime.vercel.app
- VPS: https://lyrista.ombre.work
- Independent VPS instance: https://lyristha.ombre.work (separate database, queue and media volumes)
- Repository: https://github.com/pichimail/lyrista
- Vercel Neon (separate account from the VPS database): set DATABASE_URL only in server environments.
- Private Blob: BLOB_READ_WRITE_TOKEN; do not expose to browser or commit.
- The VPS has an existing isolated PostgreSQL/Valkey/CPU worker stack. Do not expose PostgreSQL or worker ports.
- Google OAuth Web application: configure GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in each deployment's secret settings; LYRISTA_AUTH_ORIGIN is the exact public origin. Redirect URLs:
  - https://lyrista-lime.vercel.app/api/auth/callback/google
  - https://lyrista.ombre.work/api/auth/callback/google
  - https://lyristha.ombre.work/api/auth/callback/google
  - http://localhost:3000/api/auth/callback/google (development only)
- OAuth verifies Google ID tokens, audience, nonce, state and PKCE; accounts are keyed by provider subject. Existing email/password accounts are not automatically linked by email.
- Browser-only mode disables worker inference, not accounts. Cloud snapshot upload is explicit and private, with bounded per-user asset and project quotas and revision checks. The VPS uses a private persistent disk volume when LYRISTA_MEDIA_DIR is configured; Vercel uses private Blob. Neither store is publicly readable. Local IndexedDB remains available without a server.
- Model: StemSplitio/htdemucs-onnx, MIT model card, revision d54ed9eb60e258ea82131c6ee14578628816456a, file htdemucs_fp16weights.onnx, SHA-256 d05c269d0178d2a72ad484b10b11dd370193fc923201c3b27a99f848745db70a. ONNX Runtime Web is pinned. WASM is single-threaded to avoid cross-origin isolation changes to existing OAuth/landing interactions. No paid inference API. Download happens only after pressing the local separation action.
- Do not label model execution, Google sign-in or cloud upload verified without actual end-to-end evidence.
