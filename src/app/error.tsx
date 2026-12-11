"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <section className="bg-crimson-tex flex min-h-[80svh] items-center text-cream-100">
      <div className="mx-auto w-full max-w-[1200px] px-5 pb-16 pt-28 sm:px-8">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-cream-100/60">{"// Something skipped"}</p>
        <h1 className="mt-4 max-w-2xl font-serif text-[clamp(3rem,8vw,6rem)] leading-[0.95]">The needle jumped.</h1>
        <p className="mt-5 max-w-md text-[15px] leading-relaxed text-cream-100/72">
          This page hit an unexpected error. It&apos;s usually a slow upstream source — trying again tends to work.
          {error.digest ? <span className="mt-2 block font-mono text-[11.5px] text-cream-100/50">Reference: {error.digest}</span> : null}
        </p>
        <div className="mt-8 flex flex-wrap gap-2">
          <button type="button" onClick={reset} className="btn btn-ink">
            Try again
          </button>
          <Link href="/status" className="btn btn-ghost">
            Check system status
          </Link>
          <Link href="/" className="btn btn-ghost">
            Home
          </Link>
        </div>
      </div>
    </section>
  );
}
