export type LegalSection = { heading: string; body: string[]; list?: string[] };
export type LegalDoc = { slug: "terms" | "privacy" | "cookies" | "security"; title: string; summary: string; updated: string; sections: LegalSection[] };

const UPDATED = "8 December 2026";

export const LEGAL: Record<LegalDoc["slug"], LegalDoc> = {
  terms: {
    slug: "terms",
    title: "Terms of Service",
    summary: "The rules for using the hosted Lyrista site, workspace, studio and API.",
    updated: UPDATED,
    sections: [
      { heading: "Scope", body: ["These terms cover the hosted service at this domain. Self-hosted copies are governed by the MIT License in the repository and the licenses of each model and dependency (see LICENSES.md)."] },
      { heading: "Your audio", body: ["You keep every right to what you upload. You confirm you have the rights needed to process it. We process files only to produce the stems, MIDI and analysis you ask for."] },
      { heading: "Retention", body: ["Uploaded audio and results are deleted automatically after the job TTL (48 hours by default). Delete any job sooner from the Workspace."] },
      { heading: "Accounts", body: ["Accounts are optional. Keep your password private. We may suspend accounts used to abuse the service."] },
      {
        heading: "Acceptable use",
        body: ["Do not:"],
        list: ["upload material you have no right to process", "attempt to bypass size, duration or rate limits", "probe or attack the service (report issues instead — see Security)", "use URL import to fetch content in breach of the source site's terms"],
      },
      { heading: "Models", body: ["Separation and transcription quality varies by recording. Outputs are provided as-is. Model licenses: Demucs (MIT), Basic Pitch (Apache-2.0)."] },
      { heading: "Paid plans", body: ["Hosted paid plans are not live. No payment is taken. If that changes, we will publish prices and terms before charging anyone."] },
      { heading: "Liability", body: ["The service is provided “as is” without warranties. To the extent permitted by law, our liability is limited to the amount you paid us in the last 12 months."] },
      { heading: "Changes", body: ["We will update the date above when these terms change and announce material changes in the changelog."] },
    ],
  },
  privacy: {
    slug: "privacy",
    title: "Privacy Policy",
    summary: "What we store, why, and for how long. No trackers, no ads, nothing sold.",
    updated: UPDATED,
    sections: [
      {
        heading: "What we store",
        body: ["Only what a feature needs:"],
        list: [
          "Audio jobs: your file, the normalised mix, stems, MIDI and analysis — on the worker's disk, deleted after the job TTL.",
          "Account (optional): name, email, a scrypt password hash, session records and your job history list.",
          "Newsletter (optional): your email and where you subscribed.",
          "Contact form: name, email, topic and message.",
          "Server logs: request metadata including IP address, kept up to 14 days for security.",
        ],
      },
      { heading: "What we don't do", body: ["No analytics cookies, no advertising, no fingerprinting, no third-party trackers. We never sell or share personal data."] },
      { heading: "Processors", body: ["Self-hosted deployments send nothing to us. On the hosted service, audio is processed only on our own worker machines — models run locally, not via third-party APIs."] },
      { heading: "URL import", body: ["When enabled, yt-dlp fetches the URL you paste from our worker. The source site sees the worker's IP address, not yours."] },
      { heading: "Your rights", body: ["Ask for access, correction, export or deletion at privacy@lyrista.app. We reply within 30 days."] },
      { heading: "Children", body: ["The service is not directed at children under 13."] },
    ],
  },
  cookies: {
    slug: "cookies",
    title: "Cookie Policy",
    summary: "One cookie, only if you log in. Everything else stays in your browser's local storage.",
    updated: UPDATED,
    sections: [
      { heading: "The cookie", body: ["lyrista_session — strictly necessary, httpOnly, SameSite=Lax, 30 days. Set only when you sign up or log in. Removed on log out."] },
      {
        heading: "Local storage",
        body: ["Never sent to our servers:"],
        list: ["lyrista:jobs — your workspace job list and stem labels", "lyrista:studio — your studio project (tracks, clips, mixer)", "Panel layouts saved by the resizable splitters"],
      },
      { heading: "Third parties", body: ["None. No embeds, no analytics, no ad networks."] },
      { heading: "Clearing", body: ["Clear site data in your browser at any time. Local projects are not recoverable after clearing."] },
    ],
  },
  security: {
    slug: "security",
    title: "Security",
    summary: "How the system is built to keep your audio and account safe, and how to report a problem.",
    updated: UPDATED,
    sections: [
      {
        heading: "Architecture",
        body: ["The browser only talks to the web app. The web app proxies audio requests to the worker over a private network (docker-compose) — the worker never needs a public port."],
        list: ["Job ids are random 48-bit identifiers; job files live under per-job directories", "Uploads are size-capped (MAX_UPLOAD_MB) and duration-capped (MAX_DURATION_SECONDS)", "All media is decoded by ffmpeg in a separate process; Demucs runs in its own subprocess", "The worker container runs as an unprivileged user (uid 1000)"],
      },
      { heading: "Accounts", body: ["Passwords are hashed with scrypt (N=16384, 16-byte salt). Session tokens are 32 random bytes; only their SHA-256 is stored. Auth endpoints are rate-limited."] },
      { heading: "Data lifetime", body: ["Jobs are deleted after JOB_TTL_HOURS (default 48). Deleting a running job cancels Demucs and removes its files."] },
      { heading: "Dependencies", body: ["Python and model versions are pinned in worker/requirements.txt and the Dockerfile; ffmpeg is pinned via a versioned static image. Review LICENSES.md for every component."] },
      { heading: "Reporting", body: ["Email security@lyrista.app with steps to reproduce. We acknowledge within two working days and won't pursue good-faith research that respects user data."] },
    ],
  },
};
