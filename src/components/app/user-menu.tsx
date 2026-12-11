"use client";

import { Check, Copy, KeyRound, Moon, Palette, Plus, Settings2, Trash2, User, Volume2, Zap } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { logOut } from "@/app/actions/auth";
import { ACCENTS, useSettings, type Accent } from "@/lib/settings";
import { cn } from "@/lib/shared";
import { AppButton, Menu, Modal, Param, Segmented, Slider, Toggle } from "../kit";

type Me = { name: string; email: string } | null;
type KeyRow = { id: number; name: string; prefix: string; lastUsedAt: number | null; createdAt: number };

export function UserMenu() {
  const router = useRouter();
  const [me, setMe] = useState<Me>(null);
  const [checking, setChecking] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const s = useSettings();

  useEffect(() => {
    let alive = true;
    fetch("/api/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((j: { user: Me }) => alive && (setMe(j.user), setChecking(false)))
      .catch(() => alive && setChecking(false));
    return () => {
      alive = false;
    };
  }, []);

  const initial = me ? me.name.slice(0, 1).toUpperCase() : "?";
  const trigger = (
    <button
      type="button"
      aria-label={me ? `Account: ${me.name}` : "Account"}
      className={cn("grid h-8 w-8 place-items-center rounded-full border border-line-dark-strong text-[12px] font-semibold transition-colors hover:bg-white/[0.06]", me ? "bg-cream-100 text-ink-900" : "text-cream-100/60")}
    >
      {me ? initial : <User className="h-4 w-4" />}
    </button>
  );

  return (
    <>
      <Menu
        align="end"
        items={
          me
            ? [
                { label: me.name, disabled: true },
                { label: me.email, disabled: true },
                "separator",
                { label: "Workspace", onSelect: () => router.push("/workspace") },
                { label: "Studio", onSelect: () => router.push("/studio") },
                { label: "Settings", icon: <Settings2 className="h-3.5 w-3.5" />, onSelect: () => setSettingsOpen(true) },
                "separator",
                {
                  label: "Log out",
                  onSelect: () => {
                    void logOut();
                  },
                },
              ]
            : [
                { label: "Log in", onSelect: () => router.push("/login?next=/workspace") },
                { label: "Create account", onSelect: () => router.push("/signup") },
                "separator",
                { label: "Settings", icon: <Settings2 className="h-3.5 w-3.5" />, onSelect: () => setSettingsOpen(true) },
              ]
        }
        trigger={trigger}
      />
      <SettingsModal open={settingsOpen} onOpenChange={setSettingsOpen} me={me} />
    </>
  );
}

function SettingsModal({ open, onOpenChange, me }: { open: boolean; onOpenChange: (o: boolean) => void; me: Me }) {
  const s = useSettings();
  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Settings">
      <div className="grid gap-5">
        <section>
          <p className="mb-2 flex items-center gap-2 font-mono text-eyebrow uppercase text-cream-100/45">
            <Palette className="h-3.5 w-3.5" /> Accent
          </p>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(ACCENTS) as Accent[]).map((a) => (
              <button
                key={a}
                type="button"
                aria-pressed={s.accent === a}
                onClick={() => s.set({ accent: a })}
                className={cn("flex h-8 items-center gap-2 rounded-control border px-2.5 text-[12px] transition-colors", s.accent === a ? "border-cream-100 bg-white/[0.09]" : "border-line-dark-strong text-cream-100/60 hover:bg-white/[0.04]")}
              >
                <span className="h-3 w-3 rounded-full" style={{ background: ACCENTS[a].accent }} />
                {ACCENTS[a].label}
              </button>
            ))}
          </div>
        </section>

        <section className="grid gap-1">
          <Param label="Volume">
            <Toggle label="Boost output to 200%" checked={s.volumeBoost} onChange={(v) => s.set({ volumeBoost: v })} />
            <span className="tnum font-mono text-[10.5px] text-cream-100/60">{s.volumeBoost ? "2.00×" : "1.00×"}</span>
          </Param>
          <Param label="Motion">
            <Toggle label="Reduce motion" checked={s.reducedMotion} onChange={(v) => s.set({ reducedMotion: v })} />
            <span className="font-mono text-[10.5px] text-cream-100/60">{s.reducedMotion ? "off" : "on"}</span>
          </Param>
        </section>

        <section className="border-t border-line-dark pt-3">
          <p className="text-[12px] text-cream-100/65">Local CPU processing · no provider keys required.</p>
        </section>
      </div>
    </Modal>
  );
}

function ApiKeys() {
  const [keys, setKeys] = useState<KeyRow[] | null>(null);
  const [fresh, setFresh] = useState<{ name: string; key: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const load = () => fetch("/api/me/keys").then((r) => r.json()).then((j: { data: KeyRow[] }) => setKeys(j.data));
  useEffect(() => {
    void load();
  }, []);
  return (
    <div className="grid gap-2">
      {fresh ? (
        <div className="flex items-center gap-2 border border-emerald-400/40 bg-emerald-400/10 p-2">
          <code className="min-w-0 flex-1 truncate font-mono text-[11px]">{fresh.key}</code>
          <button
            type="button"
            aria-label="Copy new key"
            onClick={async () => {
              await navigator.clipboard.writeText(fresh.key);
              setCopied(true);
              setTimeout(() => setCopied(false), 1400);
            }}
            className="grid h-7 w-7 shrink-0 place-items-center rounded-md hover:bg-white/[0.08]"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
        </div>
      ) : null}
      <ul className="max-h-36 overflow-y-auto">
        {(keys ?? []).map((k) => (
          <li key={k.id} className="flex items-center gap-2 py-1 text-[12px]">
            <KeyRound className="h-3 w-3 shrink-0 text-cream-100/40" />
            <span className="truncate">{k.name}</span>
            <code className="tnum font-mono text-[10.5px] text-cream-100/45">{k.prefix}…</code>
            <span className="tnum ml-auto font-mono text-[10px] text-cream-100/35">{k.lastUsedAt ? `used ${new Date(k.lastUsedAt).toLocaleDateString()}` : "never used"}</span>
            <button
              type="button"
              aria-label={`Revoke ${k.name}`}
              onClick={() => fetch(`/api/me/keys?id=${k.id}`, { method: "DELETE" }).then(load)}
              className="grid h-6 w-6 place-items-center rounded-md text-cream-100/45 hover:bg-white/[0.06] hover:text-[#f3a4a4]"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </li>
        ))}
        {keys?.length === 0 ? <li className="py-1 text-[12px] text-cream-100/40">No keys yet.</li> : null}
      </ul>
      <AppButton
        size="sm"
        tone="outline"
        className="self-start"
        onClick={async () => {
          const r = await fetch("/api/me/keys", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: `key ${new Date().toLocaleDateString()}` }) });
          const j = (await r.json()) as { data: { name: string; key: string } };
          setFresh({ name: j.data.name, key: j.data.key });
          void load();
        }}
      >
        <Plus className="h-3.5 w-3.5" /> Generate key
      </AppButton>
      <p className="text-[11px] leading-relaxed text-cream-100/45">
        Keys authenticate <code className="font-mono">/api/worker/*</code> when the deployment sets <code className="font-mono">REQUIRE_API_KEY=true</code>. Verify one:{" "}
        <code className="font-mono">POST /api/keys/verify</code>.
      </p>
    </div>
  );
}
