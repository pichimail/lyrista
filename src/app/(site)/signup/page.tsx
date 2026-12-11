import { googleEnabled } from "@/lib/google-auth";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SignupForm } from "@/components/forms";
import { Container } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sign up", description: "Create a free Lyrista account. Self-hosting needs no account at all." };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ plan?: string }> }) {
  const { plan } = await searchParams;
  const waitlist = plan === "creator" || plan === "studio";
  return (
    <>
      <div className="bg-crimson-tex h-16 sm:h-[72px]" aria-hidden />
      <section className="bg-paper-tex py-16 sm:py-24">
        <Container className="max-w-[440px]">
          <h1 className="font-serif text-[3rem] leading-none">{waitlist ? "Join the waitlist" : "Create account"}</h1>
          <p className="mt-3 text-[14px] text-ink-600">
            {waitlist ? `Hosted ${plan} plan isn't billing yet. Your account holds your spot.` : "Free. Syncs Workspace history. Not required to use the app."}
          </p>
          {googleEnabled() && <div className="mt-6"><a href="/api/auth/google" className="btn btn-outline w-full">Continue with Google</a></div>}
          <div className="mt-8">
            <Suspense fallback={null}>
              <SignupForm />
            </Suspense>
          </div>
          <p className="mt-6 border-t border-line pt-5 text-[13.5px] text-ink-600">
            Have an account? <Link href="/login" className="text-crimson-700 underline underline-offset-2">Log in</Link> · <Link href="/terms" className="underline underline-offset-2">Terms</Link>
          </p>
        </Container>
      </section>
    </>
  );
}
