"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useForm, type FieldError } from "react-hook-form";
import { logIn, signUp } from "@/app/actions/auth";
import { sendContact } from "@/app/actions/site";
import { CONTACT_TOPICS, contactSchema, loginSchema, signupSchema, type ContactInput, type LoginInput, type SignupInput } from "@/lib/schemas";
import { cn, type ActionResult } from "@/lib/shared";

function Field({ id, label, error, hint, children }: { id: string; label: string; error?: FieldError; hint?: string; children: ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-[12.5px] font-medium text-ink-800">
        {label}
      </label>
      {children}
      <p id={`${id}-msg`} className={cn("min-h-[1rem] text-[12px]", error ? "text-crimson-700" : "text-ink-500")}>
        {error?.message ?? hint ?? ""}
      </p>
    </div>
  );
}

function Banner({ result }: { result: ActionResult | null }) {
  if (!result || result.ok) return null;
  return (
    <p role="alert" className="border-l border-crimson-700 pl-3 text-[13px] text-crimson-800">
      {result.message}
    </p>
  );
}

/* --------------------------------------------------------------- contact */

export function ContactForm() {
  const [result, setResult] = useState<ActionResult | null>(null);
  const form = useForm<ContactInput>({ resolver: zodResolver(contactSchema), defaultValues: { name: "", email: "", topic: "general", message: "", website: "" } });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    setResult(null);
    const res = await sendContact(values);
    if (!res.ok && res.fieldErrors) for (const [k, v] of Object.entries(res.fieldErrors)) form.setError(k as keyof ContactInput, { message: v });
    setResult(res);
    if (res.ok) form.reset();
  });

  if (result?.ok) {
    return (
      <div className="border-t border-line pt-6" role="status">
        {result.ref ? <p className="tnum font-mono text-eyebrow uppercase text-crimson-700">{result.ref}</p> : null}
        <p className="mt-2 font-serif text-[2.2rem] leading-tight">{result.message}</p>
        <button type="button" onClick={() => setResult(null)} className="btn btn-outline mt-6">
          Send another
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field id="c-name" label="Name" error={errors.name}>
          <input id="c-name" autoComplete="name" className="field" aria-invalid={Boolean(errors.name)} aria-describedby="c-name-msg" {...form.register("name")} />
        </Field>
        <Field id="c-email" label="Email" error={errors.email}>
          <input id="c-email" type="email" autoComplete="email" className="field" aria-invalid={Boolean(errors.email)} aria-describedby="c-email-msg" {...form.register("email")} />
        </Field>
      </div>
      <Field id="c-topic" label="Topic" error={errors.topic}>
        <select id="c-topic" className="field" aria-describedby="c-topic-msg" {...form.register("topic")}>
          {CONTACT_TOPICS.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
      </Field>
      <Field id="c-message" label="Message" error={errors.message} hint="20–5,000 characters">
        <textarea id="c-message" rows={6} className="field" aria-invalid={Boolean(errors.message)} aria-describedby="c-message-msg" {...form.register("message")} />
      </Field>
      <div aria-hidden className="absolute left-[-9999px] top-auto h-px w-px overflow-hidden">
        <label htmlFor="c-website">Website</label>
        <input id="c-website" tabIndex={-1} autoComplete="off" {...form.register("website")} />
      </div>
      <Banner result={result} />
      <div className="flex items-center justify-between gap-4 pt-2">
        <p className="text-[12px] text-ink-500">
          Used only to reply. <Link href="/privacy" className="underline underline-offset-2">Privacy</Link>
        </p>
        <button type="submit" disabled={isSubmitting} className="btn btn-crimson btn-lg">
          {isSubmitting ? "Sending" : "Send"}
        </button>
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ auth */

function useAfterAuth() {
  const router = useRouter();
  const params = useSearchParams();
  return () => {
    const next = params.get("next");
    router.push(next && /^\/(?![\/\\])/.test(next) ? next : "/workspace");
    router.refresh();
  };
}

export function LoginForm() {
  const done = useAfterAuth();
  const [result, setResult] = useState<ActionResult | null>(null);
  const form = useForm<LoginInput>({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "" } });
  const { errors, isSubmitting } = form.formState;
  const onSubmit = form.handleSubmit(async (values) => {
    setResult(null);
    const res = await logIn(values);
    setResult(res);
    if (res.ok) done();
  });
  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-2">
      <Field id="l-email" label="Email" error={errors.email}>
        <input id="l-email" type="email" autoComplete="email" className="field" aria-invalid={Boolean(errors.email)} aria-describedby="l-email-msg" {...form.register("email")} />
      </Field>
      <Field id="l-password" label="Password" error={errors.password}>
        <input id="l-password" type="password" autoComplete="current-password" className="field" aria-invalid={Boolean(errors.password)} aria-describedby="l-password-msg" {...form.register("password")} />
      </Field>
      <Banner result={result} />
      <button type="submit" disabled={isSubmitting} className="btn btn-crimson btn-lg mt-2 w-full">
        {isSubmitting ? "Checking" : "Log in"}
      </button>
    </form>
  );
}

export function SignupForm() {
  const done = useAfterAuth();
  const [result, setResult] = useState<ActionResult | null>(null);
  const form = useForm<SignupInput>({ resolver: zodResolver(signupSchema), defaultValues: { name: "", email: "", password: "" } });
  const { errors, isSubmitting } = form.formState;
  const onSubmit = form.handleSubmit(async (values) => {
    setResult(null);
    const res = await signUp(values);
    if (!res.ok && res.fieldErrors) for (const [k, v] of Object.entries(res.fieldErrors)) form.setError(k as keyof SignupInput, { message: v });
    setResult(res);
    if (res.ok) done();
  });
  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-2">
      <Field id="s-name" label="Name" error={errors.name}>
        <input id="s-name" autoComplete="name" className="field" aria-invalid={Boolean(errors.name)} aria-describedby="s-name-msg" {...form.register("name")} />
      </Field>
      <Field id="s-email" label="Email" error={errors.email}>
        <input id="s-email" type="email" autoComplete="email" className="field" aria-invalid={Boolean(errors.email)} aria-describedby="s-email-msg" {...form.register("email")} />
      </Field>
      <Field id="s-password" label="Password" error={errors.password} hint="10+ characters">
        <input id="s-password" type="password" autoComplete="new-password" className="field" aria-invalid={Boolean(errors.password)} aria-describedby="s-password-msg" {...form.register("password")} />
      </Field>
      <Banner result={result} />
      <button type="submit" disabled={isSubmitting} className="btn btn-crimson btn-lg mt-2 w-full">
        {isSubmitting ? "Creating" : "Create account"}
      </button>
    </form>
  );
}
