import { googleEnabled } from "@/lib/google-auth";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LoginForm } from "@/components/forms";
import { Container } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Log in", description: "Log in to sync your Workspace job history across devices." };

export default async function LoginPage({searchParams}:{searchParams:Promise<{oauth?:string}>}) {
  const {oauth}=await searchParams;
  return (
    <>
      <div className="bg-crimson-tex h-16 sm:h-[72px]" aria-hidden />
      <section className="bg-paper-tex py-16 sm:py-24">
        <Container className="max-w-[440px]">
          <h1 className="font-serif text-[3rem] leading-none">Log in</h1>
          {oauth==="failed" && <p role="alert" className="mt-3 text-[13px] text-crimson-700">Google sign-in could not be completed. If this email already has an account, use your existing login.</p>}
          <p className="mt-3 text-[14px] text-ink-600">Optional. Syncs your job list across devices.</p>
          {googleEnabled() && <div className="mt-6"><a href="/api/auth/google" className="btn btn-outline w-full">Continue with Google</a></div>}
          <div className="mt-8">
            <Suspense fallback={null}>
              <LoginForm />
            </Suspense>
          </div>
          <p className="mt-6 border-t border-line pt-5 text-[13.5px] text-ink-600">
            New here? <Link href="/signup" className="text-crimson-700 underline underline-offset-2">Create an account</Link>
          </p>
        </Container>
      </section>
    </>
  );
}
