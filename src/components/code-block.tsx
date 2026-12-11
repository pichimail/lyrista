import { codeToHtml } from "shiki";
import { CopyButton } from "./copy-button";

/** Shiki-highlighted block with a copy button. Server component. */
export async function CodeBlock({ code, lang = "bash", title }: { code: string; lang?: string; title?: string }) {
  const html = await codeToHtml(code.trim(), { lang, theme: "vitesse-dark" });
  return (
    <div className="overflow-hidden rounded-panel border border-ink-900 bg-ink-900">
      <div className="flex h-9 items-center justify-between border-b border-line-dark px-3.5 text-cream-100/55">
        <span className="font-mono text-[10.5px] uppercase tracking-[0.12em]">{title ?? lang}</span>
        <CopyButton text={code.trim()} />
      </div>
      <div className="overflow-x-auto px-4 py-3.5 text-[12.5px] leading-relaxed [&_pre]:!m-0 [&_pre]:!bg-transparent [&_pre]:!p-0" dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}
