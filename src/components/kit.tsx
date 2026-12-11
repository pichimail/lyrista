"use client";

/* Lyrista UI kit — Radix primitives, hairline borders, ghost layers, 4–6% hovers. */
import { Check, ChevronDown, ChevronRight, X } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { ContextMenu as CM, Dialog as D, DropdownMenu as DM, Select as S, Slider as SL, Tabs as T, ToggleGroup as TG, Tooltip as TT } from "radix-ui";
import { cn } from "@/lib/shared";

/* ---------------------------------------------------------------- buttons */

type Tone = "ghost" | "outline" | "solid" | "danger";
export function AppButton({ tone = "ghost", size = "md", className, ...rest }: ComponentProps<"button"> & { tone?: Tone; size?: "sm" | "md" }) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-control font-medium transition-colors duration-150 disabled:pointer-events-none disabled:opacity-40",
        size === "sm" ? "h-7 px-2.5 text-[12px]" : "h-8 px-3 text-[12.5px]",
        tone === "ghost" && "text-cream-100/80 hover:bg-white/[0.05] hover:text-cream-50",
        tone === "outline" && "border border-line-dark-strong text-cream-100 hover:bg-white/[0.05]",
        tone === "solid" && "bg-cream-100 text-ink-900 hover:bg-cream-50",
        tone === "danger" && "border border-crimson-500/50 text-[#f3a4a4] hover:bg-crimson-500/10",
        className,
      )}
      {...rest}
    />
  );
}

export function IconButton({ label, className, active, children, tooltip = true, ...rest }: ComponentProps<"button"> & { label: string; active?: boolean; tooltip?: boolean }) {
  const button = (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      className={cn(
        "inline-grid h-8 w-8 shrink-0 place-items-center rounded-control text-cream-100/75 transition-colors duration-150 hover:bg-white/[0.06] hover:text-cream-50 disabled:pointer-events-none disabled:opacity-35",
        active && "bg-white/[0.09] text-cream-50",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
  return tooltip ? <Tip label={label}>{button}</Tip> : button;
}

/* ---------------------------------------------------------------- tooltip */

export function Tip({ label, children, side = "top" }: { label: ReactNode; children: ReactNode; side?: "top" | "bottom" | "left" | "right" }) {
  return (
    <TT.Provider delayDuration={350} skipDelayDuration={150}>
      <TT.Root>
        <TT.Trigger asChild>{children}</TT.Trigger>
        <TT.Portal>
          <TT.Content side={side} sideOffset={6} className="z-[90] rounded-md border border-line-dark-strong bg-ink-850 px-2 py-1 text-[11.5px] text-cream-100">
            {label}
          </TT.Content>
        </TT.Portal>
      </TT.Root>
    </TT.Provider>
  );
}

/* ----------------------------------------------------------------- select */

export type SelectOption = { value: string; label: string; hint?: string };

export function Select({ value, onValueChange, options, label, className, disabled }: { value: string; onValueChange: (v: string) => void; options: SelectOption[]; label: string; className?: string; disabled?: boolean }) {
  return (
    <S.Root value={value} onValueChange={onValueChange} disabled={disabled}>
      <S.Trigger
        aria-label={label}
        className={cn(
          "inline-flex h-8 min-w-0 items-center justify-between gap-2 rounded-control border border-line-dark-strong px-2.5 text-[12.5px] text-cream-100 outline-none transition-colors hover:bg-white/[0.04] focus-visible:border-ember-400 disabled:opacity-40",
          className,
        )}
      >
        <span className="truncate">
          <S.Value />
        </span>
        <S.Icon>
          <ChevronDown className="h-3.5 w-3.5 opacity-60" />
        </S.Icon>
      </S.Trigger>
      <S.Portal>
        <S.Content position="popper" sideOffset={4} className={cn(menuContent, "min-w-[var(--radix-select-trigger-width)]")}>
          <S.Viewport>
            {options.map((o) => (
              <S.Item key={o.value} value={o.value} className={cn(menuItem, "h-auto min-h-8 py-1.5 pl-7")}>
                <S.ItemIndicator className="absolute left-2 inline-flex">
                  <Check className="h-3.5 w-3.5" />
                </S.ItemIndicator>
                <span className="flex flex-col">
                  <S.ItemText>{o.label}</S.ItemText>
                  {o.hint ? <span className="text-[11px] text-cream-100/45">{o.hint}</span> : null}
                </span>
              </S.Item>
            ))}
          </S.Viewport>
        </S.Content>
      </S.Portal>
    </S.Root>
  );
}

/* ------------------------------------------------------------------ menus */

export const menuContent =
  "z-[80] min-w-[12rem] overflow-hidden rounded-[10px] border border-line-dark-strong bg-ink-850 p-1 text-[13px] text-cream-100 shadow-[0_16px_40px_-16px_rgba(0,0,0,0.7)]";
export const menuItem =
  "relative flex h-8 cursor-default select-none items-center gap-2.5 rounded-md px-2.5 outline-none data-[highlighted]:bg-white/[0.06] data-[disabled]:pointer-events-none data-[disabled]:opacity-40";
const menuSep = "my-1 h-px bg-line-dark";

export type MenuAction = { label: string; icon?: ReactNode; onSelect?: () => void; disabled?: boolean; danger?: boolean; shortcut?: string; children?: MenuAction[] } | "separator";

function renderDropdown(items: MenuAction[]): ReactNode {
  return items.map((item, i) =>
    item === "separator" ? (
      <DM.Separator key={`s${i}`} className={menuSep} />
    ) : item.children ? (
      <DM.Sub key={item.label}>
        <DM.SubTrigger className={menuItem}>
          {item.icon}
          <span className="flex-1">{item.label}</span>
          <ChevronRight className="h-3.5 w-3.5 opacity-50" />
        </DM.SubTrigger>
        <DM.Portal>
          <DM.SubContent sideOffset={6} className={menuContent}>
            {renderDropdown(item.children)}
          </DM.SubContent>
        </DM.Portal>
      </DM.Sub>
    ) : (
      <DM.Item key={item.label} disabled={item.disabled} onSelect={item.onSelect} className={cn(menuItem, item.danger && "text-[#f3a4a4]")}>
        {item.icon}
        <span className="flex-1">{item.label}</span>
        {item.shortcut ? <span className="font-mono text-[10.5px] text-cream-100/40">{item.shortcut}</span> : null}
      </DM.Item>
    ),
  );
}

function renderContext(items: MenuAction[]): ReactNode {
  return items.map((item, i) =>
    item === "separator" ? (
      <CM.Separator key={`s${i}`} className={menuSep} />
    ) : item.children ? (
      <CM.Sub key={item.label}>
        <CM.SubTrigger className={menuItem}>
          {item.icon}
          <span className="flex-1">{item.label}</span>
          <ChevronRight className="h-3.5 w-3.5 opacity-50" />
        </CM.SubTrigger>
        <CM.Portal>
          <CM.SubContent sideOffset={6} className={menuContent}>
            {renderContext(item.children)}
          </CM.SubContent>
        </CM.Portal>
      </CM.Sub>
    ) : (
      <CM.Item key={item.label} disabled={item.disabled} onSelect={item.onSelect} className={cn(menuItem, item.danger && "text-[#f3a4a4]")}>
        {item.icon}
        <span className="flex-1">{item.label}</span>
        {item.shortcut ? <span className="font-mono text-[10.5px] text-cream-100/40">{item.shortcut}</span> : null}
      </CM.Item>
    ),
  );
}

export function Menu({ trigger, items, align = "end" }: { trigger: ReactNode; items: MenuAction[]; align?: "start" | "end" | "center" }) {
  return (
    <DM.Root modal={false}>
      <DM.Trigger asChild>{trigger}</DM.Trigger>
      <DM.Portal>
        <DM.Content align={align} sideOffset={4} className={menuContent}>
          {renderDropdown(items)}
        </DM.Content>
      </DM.Portal>
    </DM.Root>
  );
}

/** Right-click / Shift+F10 / long-press menu. The child must be focusable for keyboard access. */
export function ContextActions({ items, children, disabled }: { items: MenuAction[]; children: ReactNode; disabled?: boolean }) {
  return (
    <CM.Root modal={false}>
      <CM.Trigger asChild disabled={disabled}>
        {children}
      </CM.Trigger>
      <CM.Portal>
        <CM.Content className={menuContent}>{renderContext(items)}</CM.Content>
      </CM.Portal>
    </CM.Root>
  );
}

/* -------------------------------------------------------------- segmented */

export function Segmented({ value, onValueChange, options, label, className }: { value: string; onValueChange: (v: string) => void; options: { value: string; label: ReactNode; title?: string }[]; label: string; className?: string }) {
  return (
    <TG.Root
      type="single"
      value={value}
      onValueChange={(v) => v && onValueChange(v)}
      aria-label={label}
      className={cn("inline-flex h-8 items-center rounded-control border border-line-dark-strong p-0.5", className)}
    >
      {options.map((o) => (
        <TG.Item
          key={o.value}
          value={o.value}
          title={o.title}
          className="inline-flex h-full items-center rounded-[6px] px-2.5 text-[12px] text-cream-100/60 transition-colors hover:text-cream-100 data-[state=on]:bg-white/[0.09] data-[state=on]:text-cream-50"
        >
          {o.label}
        </TG.Item>
      ))}
    </TG.Root>
  );
}

/* ------------------------------------------------------------------- tabs */

export const Tabs = T.Root;
export const TabsContent = T.Content;
export function TabsList({ className, ...rest }: ComponentProps<typeof T.List>) {
  return <T.List className={cn("flex items-center gap-4 border-b border-line-dark px-3", className)} {...rest} />;
}
export function TabsTrigger({ className, ...rest }: ComponentProps<typeof T.Trigger>) {
  return (
    <T.Trigger
      className={cn(
        "-mb-px h-10 border-b border-transparent text-[12.5px] text-cream-100/55 transition-colors hover:text-cream-100 data-[state=active]:border-cream-100 data-[state=active]:text-cream-50",
        className,
      )}
      {...rest}
    />
  );
}

/* ----------------------------------------------------------------- slider */

export function Slider({ value, onChange, min = 0, max = 1, step = 0.01, label, orientation = "horizontal", className }: { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; label: string; orientation?: "horizontal" | "vertical"; className?: string }) {
  const vertical = orientation === "vertical";
  return (
    <SL.Root
      value={[value]}
      min={min}
      max={max}
      step={step}
      orientation={orientation}
      onValueChange={(v) => onChange(v[0] ?? value)}
      aria-label={label}
      className={cn("relative flex touch-none select-none items-center", vertical ? "h-full w-5 flex-col" : "h-5 w-full", className)}
    >
      <SL.Track className={cn("relative grow overflow-hidden rounded-full bg-white/[0.12]", vertical ? "w-[3px]" : "h-[3px]")}>
        <SL.Range className={cn("absolute rounded-full bg-cream-100/80", vertical ? "w-full" : "h-full")} />
      </SL.Track>
      <SL.Thumb className="block h-3 w-3 rounded-full bg-cream-100 shadow-[0_0_0_1px_rgba(0,0,0,0.4)] outline-none focus-visible:ring-2 focus-visible:ring-ember-400" aria-label={label} />
    </SL.Root>
  );
}

/* ---------------------------------------------------------- dialog / sheet */

export function Modal({ open, onOpenChange, title, children, footer }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-[85] bg-black/50" />
        <D.Content className="fixed left-1/2 top-1/2 z-[86] w-[min(92vw,380px)] -translate-x-1/2 -translate-y-1/2 rounded-panel border border-line-dark-strong bg-ink-900 p-4 text-cream-100 outline-none">
          <div className="flex items-center justify-between">
            <D.Title className="text-[14px] font-medium">{title}</D.Title>
            <D.Close asChild>
              <IconButton label="Close" tooltip={false}>
                <X className="h-4 w-4" />
              </IconButton>
            </D.Close>
          </div>
          <D.Description className="sr-only">{title}</D.Description>
          <div className="mt-3">{children}</div>
          {footer ? <div className="mt-4 flex justify-end gap-2">{footer}</div> : null}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

/** Mobile bottom sheet (focus-trapped). */
export function Sheet({ open, onOpenChange, title, children }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; children: ReactNode }) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-[85] bg-black/50" />
        <D.Content className="fixed inset-x-0 bottom-0 z-[86] max-h-[85dvh] overflow-y-auto rounded-t-[16px] border-t border-line-dark-strong bg-ink-900 pb-[env(safe-area-inset-bottom)] text-cream-100 outline-none">
          <div className="sticky top-0 flex items-center justify-between border-b border-line-dark bg-ink-900 px-4 py-2.5">
            <D.Title className="text-[13px] font-medium">{title}</D.Title>
            <D.Close asChild>
              <IconButton label="Close" tooltip={false}>
                <X className="h-4 w-4" />
              </IconButton>
            </D.Close>
          </div>
          <D.Description className="sr-only">{title}</D.Description>
          <div className="p-3">{children}</div>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

/* ------------------------------------------------------------ small parts */

export function Progress({ value, indeterminate, className }: { value: number; indeterminate?: boolean; className?: string }) {
  return (
    <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={indeterminate ? undefined : Math.round(value * 100)} className={cn("relative h-px w-full overflow-hidden bg-white/[0.12]", className)}>
      {indeterminate ? (
        <div className="indeterminate absolute inset-y-0 w-1/3 bg-ember-400" />
      ) : (
        <div className="absolute inset-y-0 left-0 bg-ember-400 transition-[width] duration-500 ease-out-quint" style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} />
      )}
    </div>
  );
}

export function Dot({ tone }: { tone: "ok" | "warn" | "bad" | "idle" }) {
  return (
    <span
      aria-hidden
      className={cn("inline-block h-1.5 w-1.5 shrink-0 rounded-full", tone === "ok" && "bg-emerald-400", tone === "warn" && "bg-amber-400", tone === "bad" && "bg-[#f07272]", tone === "idle" && "bg-cream-100/30")}
    />
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="kbd">{children}</kbd>;
}
