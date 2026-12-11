"use client";

import { Menu as MenuIcon, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Dialog } from "radix-ui";
import { logOut } from "@/app/actions/auth";
import { cn } from "@/lib/shared";
import { footerColumns, primaryNav, secondaryNav } from "@/lib/site";
import { LogoMark } from "./icons";

export function HeaderClient() {
  const pathname = usePathname();
  const [user, setUser] = useState<{ name: string; email: string } | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/me", { cache: "no-store" })
      .then((r) => r.json() as Promise<{ user: { name: string; email: string } | null }>)
      .then((j) => alive && setUser(j.user ?? null))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [pathname]);
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const active = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className={cn("fixed inset-x-0 top-0 z-50 text-cream-100 transition-colors duration-300", scrolled ? "bg-crimson-800 shadow-[0_1px_0_rgb(255_255_255/0.07)]" : "bg-transparent")}>
      <div className="mx-auto grid h-16 max-w-[1200px] grid-cols-[1fr_auto_1fr] items-center px-4 sm:h-[72px] sm:px-8">
        <nav aria-label="Primary" className="flex items-center">
          <Dialog.Root open={open} onOpenChange={setOpen}>
            <Dialog.Trigger asChild>
              <button type="button" className="-ml-2 grid h-10 w-10 place-items-center rounded-control transition-colors hover:bg-white/10 md:hidden" aria-label="Open menu">
                <MenuIcon className="h-5 w-5" />
              </button>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Content className="bg-crimson-tex fixed inset-0 z-[70] flex flex-col overflow-y-auto text-cream-100 outline-none md:hidden">
                <Dialog.Title className="sr-only">Menu</Dialog.Title>
                <Dialog.Description className="sr-only">Site navigation</Dialog.Description>
                <div className="grid h-16 grid-cols-[1fr_auto_1fr] items-center px-4">
                  <Dialog.Close asChild>
                    <button type="button" aria-label="Close menu" className="-ml-2 grid h-10 w-10 place-items-center rounded-control hover:bg-white/10">
                      <X className="h-5 w-5" />
                    </button>
                  </Dialog.Close>
                  <Link href="/" onClick={() => setOpen(false)} className="flex items-center gap-2 text-[15px] font-semibold">
                    <LogoMark className="h-[18px] w-[18px]" />
                    Lyrista
                  </Link>
                  <span />
                </div>
                <nav aria-label="Mobile" className="flex-1 px-6 pb-10 pt-4">
                  <ul>
                    {[...primaryNav, ...secondaryNav].map((l) => (
                      <li key={l.href} className="border-b border-line-dark">
                        <Link href={l.href} onClick={() => setOpen(false)} aria-current={active(l.href) ? "page" : undefined} className="flex items-center justify-between py-3 font-serif text-[2rem] leading-none">
                          {l.label}
                          {active(l.href) ? <span className="h-1.5 w-1.5 rounded-full bg-cream-100" /> : null}
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <ul className="mt-8 grid grid-cols-2 gap-y-2.5 text-[14px] text-cream-100/75">
                    {footerColumns[4].links.concat(footerColumns[3].links).map((l) => (
                      <li key={l.href}>
                        <Link href={l.href} onClick={() => setOpen(false)}>
                          {l.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-10 grid grid-cols-2 gap-2">
                    <Link href="/workspace" onClick={() => setOpen(false)} className="btn btn-ink btn-lg">
                      Open Workspace
                    </Link>
                    <Link href={user ? "/workspace" : "/login"} onClick={() => setOpen(false)} className="btn btn-ghost btn-lg">
                      {user ? user.name.split(" ")[0] : "Log in"}
                    </Link>
                  </div>
                </nav>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
          <ul className="hidden items-center gap-5 text-[13px] md:flex lg:gap-6">
            {primaryNav.map((l) => (
              <li key={l.href}>
                <Link href={l.href} aria-current={active(l.href) ? "page" : undefined} className={cn("transition-opacity hover:opacity-100", active(l.href) ? "opacity-100" : "opacity-80")}>
                  <span className="mr-[3px] opacity-55">{"//"}</span>
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <Link href="/" className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.01em]" aria-label="Lyrista home">
          <LogoMark className="h-[18px] w-[18px]" />
          Lyrista
        </Link>

        <div className="flex items-center justify-end gap-1 sm:gap-1.5">
          {secondaryNav.map((l) => (
            <Link key={l.href} href={l.href} className={cn("hidden rounded-md px-2 py-1.5 text-[13px] transition-opacity hover:opacity-100 lg:block", active(l.href) ? "opacity-100" : "opacity-75")}>
              {l.label}
            </Link>
          ))}
          {user ? (
            <form action={logOut} className="hidden lg:block">
              <button className="rounded-md px-2 py-1.5 text-[13px] opacity-75 transition-opacity hover:opacity-100" title={user.email}>
                Log out
              </button>
            </form>
          ) : (
            <Link href="/login" className={cn("hidden rounded-md px-2 py-1.5 text-[13px] transition-opacity hover:opacity-100 lg:block", active("/login") ? "opacity-100" : "opacity-75")}>
              Log in
            </Link>
          )}
          <Link href="/workspace" className="btn btn-glass btn-sm sm:h-9 sm:px-3.5 sm:text-[13px]">
            <span className="sm:hidden">Open</span>
            <span className="hidden sm:inline">Open Workspace</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
