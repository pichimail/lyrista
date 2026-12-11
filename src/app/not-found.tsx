import Link from "next/link";
import { SiteFooter } from "@/components/site-footer";
import { HeaderClient as SiteHeader } from "@/components/site-header-client";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="bg-crimson-tex flex min-h-[78svh] items-center text-cream-100">
        <div className="mx-auto w-full max-w-[1200px] px-5 pb-16 pt-28 sm:px-8">
          <p className="font-mono text-eyebrow uppercase text-cream-100/60">{"// 404"}</p>
          <h1 className="mt-4 max-w-2xl font-serif text-[clamp(3rem,8vw,6rem)] leading-[0.95]">The groove runs out here.</h1>
          <div className="mt-8 flex flex-wrap gap-2">
            <Link href="/" className="btn btn-ink">
              Home
            </Link>
            <Link href="/workspace" className="btn btn-ghost">
              Workspace
            </Link>
            <Link href="/docs" className="btn btn-ghost">
              Docs
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
