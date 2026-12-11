"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { subscribe } from "@/app/actions/site";
import { newsletterSchema, type NewsletterInput } from "@/lib/schemas";
import { cn } from "@/lib/shared";

export function NewsletterForm({ source = "footer" }: { source?: string }) {
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const form = useForm<NewsletterInput>({ resolver: zodResolver(newsletterSchema), defaultValues: { email: "", source } });
  const error = form.formState.errors.email?.message;

  const onSubmit = form.handleSubmit(async (values) => {
    setResult(null);
    const res = await subscribe(values);
    setResult(res);
    if (res.ok) form.reset({ email: "", source });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="w-full">
      <label htmlFor={`nl-${source}`} className="sr-only">
        Email
      </label>
      <div className={cn("flex items-center gap-2 border-b pb-2 transition-colors", error ? "border-[#f07272]" : "border-line-dark-strong focus-within:border-cream-100")}>
        <input
          id={`nl-${source}`}
          type="email"
          autoComplete="email"
          placeholder="you@studio.com"
          aria-invalid={Boolean(error)}
          aria-describedby={`nl-${source}-msg`}
          className="h-10 min-w-0 flex-1 bg-transparent text-[15px] text-cream-100 outline-none placeholder:text-cream-100/35"
          {...form.register("email")}
        />
        <button type="submit" disabled={form.formState.isSubmitting} className="btn btn-sm btn-cream">
          {form.formState.isSubmitting ? "Sending" : "Subscribe"}
        </button>
      </div>
      <p id={`nl-${source}-msg`} aria-live="polite" className={cn("mt-2 min-h-[1.1rem] text-[12px]", error || (result && !result.ok) ? "text-[#f3a4a4]" : "text-cream-100/60")}>
        {error ?? result?.message ?? "Monthly at most. One-click unsubscribe."}
      </p>
    </form>
  );
}
