"use client";

import { Check, Copy, KeyRound, LogIn, LogOut, Palette, Settings2, User as UserIcon, Volume2, Plug } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Dialog, DropdownMenu as M } from "radix-ui";
import { logOut } from "@/app/actions/auth";
import { cn } from "@/lib/shared";
import { CopyButton } from "./copy-button";
import { ACCENTS, initialsOf, usePrefs, type Accent, type MotionPref } from "./settings/prefs-store";

type Me = { name: string; email: string } | null;
type ApiKey = { id: number; name: string; prefix: string; createdAt: string; lastUsedAt: string | null };

const MENU_ITEM =
  "relative flex h-8 cursor-pointer select-none items-center gap-2.5 rounded-md px-2.5 text-[13px] text-cream-100/85 outline-none data-[highlighted]:bg-white/[0.07] data-[highlighted]:text-cream-50";

export function UserMenu({ dark = true }: { dark?: boolean }) {
  const [me, setMe] = useState<Me>(null);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("profile");
  const name = usePrefs((s) => s.name);
  const accent = usePrefs((s) => s.accent);

  useEffect(() => {
    fetch("/api/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { user: null }))
      .then((j: { user: Me }) => setMe(j.user))
      .catch(() => undefined);
    const onOpen = () => setOpen(true);
    window.addEventListener("lyrista:open-settings", onOpen);
    return () => window.removeEventListener("lyrista:open-settings", onOpen);
  }, []);

  const initials = initialsOf(name, me?.email);

  return (
    <>
      <M.Root>
        <M.Trigger asChild>
          <button
            type="button"
            aria-label="Account and settings"
            className={cn(
              "grid h-8 w-8 shrink-0 place-items-center rounded-full text-[11.5px] font-semibold transition-transform hover:scale-[1.05] focus-visible:outline-2",
              dark ? "bg-cream-100 text-ink-900" : "bg-ink-900 text-cream-100",
            )}
            style={{ boxShadow: `inset 0 0 0 2px color-mix(in srgb, ${ACCENTS.find((a) => a.id === accent)?.swatch} 55%, transparent)` }}
          >
            {initials}
          </button>
        </M.Trigger>
        <M.Portal>
          <M.Content align="end" sideOffset={8} className="z-[90] min-w-[15rem] overflow-hidden rounded-[12px] border border-line-dark-strong bg-ink-850 p-1 text-cream-100 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.8)]">
            <div className="flex items-center gap-2.5 border-b border-line-dark px-2.5 py-2.5">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-cream-100 text-[11px] font-semibold text-ink-900">{initials}</span>
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-medium">{name || me?.name || "Guest"}</span>
                <span className="block truncate text-[11.5px] text-cream-100/45">{me?.email ?? "Local profile · no account"}</span>
              </span>
            </div>
            <div className="py-1">
              <Item icon={<UserIcon className="h-3.5 w-3.5" />} onSelect={() => (setTab("profile"), setOpen(true))}>
                Profile &amp; settings
              </Item>
              <Item icon={<KeyRound className="h-3.5 w-3.5" />} onSelect={() => (setTab("developer"), setOpen(true))}>
                API keys &amp; integration
              </Item>
              <M.Separator className="my-1 h-px bg-line-dark" />
              <LinkItem href="/workspace" icon={<Settings2 className="h-3.5 w-3.5" />}>
                Workspace
              </LinkItem>
              <LinkItem href="/studio" icon={<Plug className="h-3.5 w-3.5" />}>
                Studio
              </LinkItem>
              <M.Separator className="my-1 h-px bg-line-dark" />
              {me ? (
                <form action={logOut}>
                  <button type="submit" className={cn(MENU_ITEM, "w-full text-[#f3a4a4]")}>
                    <LogOut className="h-3.5 w-3.5" /> Log out
                  </button>
                </form>
              ) : (
                <LinkItem href="/login" icon={<LogIn className="h-3.5 w-3.5" />}>
                  Log in / sign up
                </LinkItem>
              )}
            </div>
          </M.Content>
        </M.Portal>
      </M.Root>
      <SettingsDialog open={open} onOpenChange={setOpen} tab={tab} onTab={setTab} me={me} />
    </>
  );
}

function Item({ children, icon, onSelect }: { children: ReactNode; icon: ReactNode; onSelect?: () => void }) {
  return (
    <M.Item className={MENU_ITEM} onSelect={(e: Event) => { e.preventDefault(); onSelect?.(); }}>
      {icon}
      {children}
    </M.Item>
  );
}
function LinkItem({ children, icon, href }: { children: ReactNode; icon: ReactNode; href: string }) {
  return (
    <M.Item asChild className={MENU_ITEM}>
      <Link href={href}>
        {icon}
        {children}
      </Link>
    </M.Item>
  );
}

/* --------------------------------------------------------------- dialog */

type Tab = "profile" | "appearance" | "audio" | "integrations" | "developer";
const TABS: { id: Tab; label: string; icon: typeof UserIcon }[] = [
  { id: "profile", label: "Profile", icon: UserIcon },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "audio", label: "Audio", icon: Volume2 },
  { id: "integrations", label: "BYOK", icon: Plug },
  { id: "developer", label: "API & build", icon: KeyRound },
];

function SettingsDialog({ open, onOpenChange, tab, onTab, me }: { open: boolean; onOpenChange: (o: boolean) => void; tab: Tab; onTab: (t: Tab) => void; me: Me }) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[85] bg-black/55" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[86] grid h-[min(88dvh,640px)] w-[min(94vw,860px)] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-[16px] border border-line-dark-strong bg-ink-900 text-cream-100 outline-none md:grid-cols-[180px_1fr]">
          <div className="flex shrink-0 gap-1 overflow-x-auto border-b border-line-dark p-2 md:flex-col md:border-b-0 md:border-r">
            <Dialog.Title className="sr-only">User settings</Dialog.Title>
            <Dialog.Description className="sr-only">Profile, appearance, audio, keys and integration</Dialog.Description>
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onTab(t.id)}
                aria-current={tab === t.id ? "page" : undefined}
                className={cn("flex h-9 shrink-0 items-center gap-2 rounded-lg px-3 text-[13px] transition-colors", tab === t.id ? "bg-white/[0.09] text-cream-50" : "text-cream-100/60 hover:bg-white/[0.05] hover:text-cream-100")}
              >
                <t.icon className="h-4 w-4" />
                {t.label}
              </button>
            ))}
          </div>
          <div className="thin-scroll min-h-0 overflow-y-auto p-5 sm:p-7">
            {tab === "profile" ? <ProfileTab me={me} /> : null}
            {tab === "appearance" ? <AppearanceTab /> : null}
            {tab === "audio" ? <AudioTab /> : null}
            {tab === "integrations" ? <ByokTab /> : null}
            {tab === "developer" ? <DeveloperTab me={me} /> : null}
          </div>
          <Dialog.Close asChild>
            <button type="button" aria-label="Close settings" className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-lg text-cream-100/60 hover:bg-white/[0.07] hover:text-cream-50">
              ✕
            </button>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="grid gap-1.5">
      <span className="text-[12.5px] font-medium text-cream-100/85">{label}</span>
      {children}
      {hint ? <span className="text-[11.5px] leading-relaxed text-cream-100/40">{hint}</span> : null}
    </label>
  );
}

function ProfileTab({ me }: { me: Me }) {
  const name = usePrefs((s) => s.name);
  const set = usePrefs((s) => s.set);
  return (
    <div className="grid max-w-sm gap-5">
      <h2 className="font-serif text-[1.8rem] leading-none">Profile</h2>
      <div className="flex items-center gap-3">
        <span className="grid h-14 w-14 place-items-center rounded-full bg-cream-100 font-serif text-[1.4rem] text-ink-900">{initialsOf(name, me?.email)}</span>
        <div className="text-[13px] text-cream-100/60">
          <p>{me?.email ?? "Local guest"}</p>
          {me ? <p className="text-emerald-300/80">Synced account</p> : <Link href="/login" className="text-ember-400 underline underline-offset-2">Log in to sync keys and jobs</Link>}
        </div>
      </div>
      <Row label="Display name">
        <input value={name} onChange={(e) => set({ name: e.target.value.slice(0, 40) })} placeholder="Your name" className="field field-dark h-10 text-[13.5px]" />
      </Row>
      <p className="text-[12px] leading-relaxed text-cream-100/45">Used for the avatar initials across the site and apps. Stored in this browser.</p>
    </div>
  );
}

function AppearanceTab() {
  const accent = usePrefs((s) => s.accent);
  const motion = usePrefs((s) => s.motion);
  const set = usePrefs((s) => s.set);
  const motions: { id: MotionPref; label: string }[] = [
    { id: "system", label: "System" },
    { id: "on", label: "Full" },
    { id: "off", label: "Reduced" },
  ];
  return (
    <div className="grid max-w-md gap-7">
      <h2 className="font-serif text-[1.8rem] leading-none">Appearance</h2>
      <fieldset>
        <legend className="text-[12.5px] font-medium text-cream-100/85">Primary colour</legend>
        <div className="mt-3 flex flex-wrap gap-2.5">
          {ACCENTS.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => set({ accent: a.id as Accent })}
              aria-pressed={accent === a.id}
              title={a.label}
              className={cn("grid h-10 w-10 place-items-center rounded-full transition-transform hover:scale-105", accent === a.id && "ring-2 ring-cream-100 ring-offset-2 ring-offset-ink-900")}
              style={{ background: a.swatch }}
            >
              {accent === a.id ? <Check className="h-4 w-4 text-white" /> : null}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="text-[12.5px] font-medium text-cream-100/85">Motion</legend>
        <div className="mt-3 inline-flex h-9 items-center rounded-lg border border-line-dark-strong p-0.5">
          {motions.map((m) => (
            <button key={m.id} type="button" aria-pressed={motion === m.id} onClick={() => set({ motion: m.id })} className={cn("h-full rounded-md px-3.5 text-[12.5px] transition-colors", motion === m.id ? "bg-cream-100 text-ink-900" : "text-cream-100/60 hover:text-cream-100")}>
              {m.label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-[11.5px] text-cream-100/40">Reduced stops decorative animation and shortens transitions.</p>
      </fieldset>
    </div>
  );
}

function AudioTab() {
  const boost = usePrefs((s) => s.boost);
  const set = usePrefs((s) => s.set);
  return (
    <div className="grid max-w-md gap-5">
      <h2 className="font-serif text-[1.8rem] leading-none">Audio</h2>
      <Row label={`Output amplifier · ${Math.round(boost * 100)}%`} hint="Routed through a WebAudio gain stage, so volume can exceed the browser's 100% cap. Applies to Workspace stem players.">
        <input type="range" min={1} max={2} step={0.05} value={boost} onChange={(e) => set({ boost: Number(e.target.value) })} className="range w-full" style={{ ["--p" as string]: `${((boost - 1) / 1) * 100}%` }} aria-label="Volume amplifier" />
      </Row>
      <div className="flex justify-between font-mono text-[10.5px] text-cream-100/40">
        <span>100%</span>
        <span className={boost > 1.4 ? "text-ember-400" : ""}>{boost >= 1.95 ? "200% · max" : boost > 1 ? "boost" : "unity"}</span>
        <span>200%</span>
      </div>
    </div>
  );
}

function ByokTab() {
  const byok = usePrefs((s) => s.byok);
  const set = usePrefs((s) => s.set);
  const fields: { key: keyof typeof byok; label: string; placeholder: string }[] = [
    { key: "openai", label: "OpenAI", placeholder: "sk-…" },
    { key: "replicate", label: "Replicate", placeholder: "r8_…" },
    { key: "huggingface", label: "Hugging Face", placeholder: "hf_…" },
  ];
  return (
    <div className="grid max-w-md gap-5">
      <h2 className="font-serif text-[1.8rem] leading-none">Bring your own key</h2>
      {fields.map((f) => (
        <Row key={f.key} label={f.label} hint="Optional reference only; not connected to inference. Keys are not persisted.">
          <input type="password" value={byok[f.key]} placeholder={f.placeholder} onChange={(e) => set({ byok: { ...byok, [f.key]: e.target.value } })} className="field field-dark h-10 font-mono text-[12.5px]" autoComplete="off" />
        </Row>
      ))}
      <p className="rounded-lg border border-line-dark bg-white/[0.03] p-3 text-[12px] leading-relaxed text-cream-100/55">
        The built-in Demucs, Basic Pitch and Whisper lyrics run on your own worker without any external key. BYOK is for optional hosted models in your own integrations.
      </p>
    </div>
  );
}

/* ----------------------------------------------------------- developer */

function DeveloperTab({ me }: { me: Me }) {
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [name, setName] = useState("My app");
  const [newKey, setNewKey] = useState<string | null>(null);
  const [origin, setOrigin] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => setOrigin(window.location.origin), []);
  const load = useCallback(async () => {
    if (!me) return;
    const r = await fetch("/api/keys");
    if (r.ok) setKeys(((await r.json()) as { data: ApiKey[] }).data);
  }, [me]);
  useEffect(() => void load(), [load]);

  const create = async () => {
    setBusy(true);
    const r = await fetch("/api/keys", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name }) });
    const j = (await r.json()) as { data?: { key: string } };
    if (j.data?.key) setNewKey(j.data.key);
    await load();
    setBusy(false);
  };
  const remove = async (id: number) => {
    await fetch(`/api/keys?id=${id}`, { method: "DELETE" });
    await load();
  };

  const curl = `# STEM separation
curl -X POST ${origin || "https://<your-app>"}/api/worker/jobs \\
  -F file=@song.mp3 -F model=htdemucs_ft

# MIDI from a stem
curl -X POST ${origin || "https://<your-app>"}/api/worker/midi \\
  -H 'content-type: application/json' \\
  -d '{"job_id":"<job-id>","stem":"bass"}'

# Timestamped lyrics (faster-whisper)
curl -X POST ${origin || "https://<your-app>"}/api/worker/jobs/<job-id>/stt \\
  -H 'content-type: application/json' \\
  -d '{"model":"tiny"}'`;

  const js = `const form = new FormData();
form.append("file", file);
form.append("model", "htdemucs");
const response = await fetch("/api/worker/jobs", {method:"POST", body:form});
if (!response.ok) throw new Error(await response.text());
const job = await response.json();
console.log(job.id);`;

  return (
    <div className="grid gap-7">
      <div>
        <h2 className="font-serif text-[1.8rem] leading-none">API &amp; build</h2>
        <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-cream-100/55">
          Integrate Lyrista STEM and MIDI generation into a music app, AI creator or DAW builder. Full guide in <a className="text-ember-400 underline underline-offset-2" href="https://github.com/pichimail/lyrista/blob/main/INTEGRATIONS.md" target="_blank" rel="noreferrer">INTEGRATIONS.md</a>.
        </p>
      </div>

      <section className="grid gap-3 rounded-xl border border-line-dark p-4">
        <h3 className="text-[12.5px] font-medium">Your API keys</h3>
        {me ? (
          <>
            <div className="flex gap-2">
              <input value={name} onChange={(e) => setName(e.target.value)} aria-label="Key name" className="field field-dark h-9 flex-1 text-[13px]" />
              <button type="button" onClick={create} disabled={busy} className="btn btn-sm btn-cream">
                <KeyRound className="h-3.5 w-3.5" /> Generate
              </button>
            </div>
            {newKey ? (
              <div className="flex items-center gap-2 rounded-lg border border-emerald-400/30 bg-emerald-400/10 p-2.5">
                <code className="min-w-0 flex-1 truncate font-mono text-[12px] text-emerald-200">{newKey}</code>
                <CopyButton text={newKey} />
              </div>
            ) : null}
            <ul className="divide-y divide-line-dark">
              {keys.map((k) => (
                <li key={k.id} className="flex items-center gap-3 py-2 text-[12.5px]">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{k.name}</span>
                    <span className="tnum font-mono text-[11px] text-cream-100/40">{k.prefix}… · {new Date(k.createdAt).toLocaleDateString()}</span>
                  </span>
                  <button type="button" onClick={() => remove(k.id)} className="text-[11.5px] text-[#f3a4a4] hover:underline">
                    Revoke
                  </button>
                </li>
              ))}
              {!keys.length ? <li className="py-1 text-[12px] text-cream-100/40">No keys yet.</li> : null}
            </ul>
          </>
        ) : (
          <p className="text-[12.5px] text-cream-100/55">
            <Link href="/login" className="text-ember-400 underline underline-offset-2">Log in</Link> to generate account-backed keys. A local CPU backend is required.
          </p>
        )}
      </section>

      <section className="grid gap-3">
        <h3 className="text-[12.5px] font-medium">Copy-prompt · terminal</h3>
        <CodeSnippet text={curl} />
        <h3 className="pt-2 text-[12.5px] font-medium">Copy-prompt · JavaScript</h3>
        <CodeSnippet text={js} />
        <p className="text-[11.5px] text-cream-100/40">
          Repository: <a className="underline underline-offset-2" href="https://github.com/pichimail/lyrista" target="_blank" rel="noreferrer">github.com/pichimail/lyrista</a> · one-shot prompt: <code>prompts/one-shot-build.md</code>
        </p>
      </section>
    </div>
  );
}

function CodeSnippet({ text }: { text: string }) {
  return (
    <div className="relative rounded-xl border border-line-dark bg-ink-950">
      <pre className="thin-scroll overflow-x-auto p-3.5 pr-12 font-mono text-[11.5px] leading-relaxed text-cream-100/80">{text}</pre>
      <span className="absolute right-2 top-2">
        <CopyButton text={text} />
      </span>
    </div>
  );
}
