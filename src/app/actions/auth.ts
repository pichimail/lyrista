"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { browserPreview } from "@/lib/preview-mode";
import { users } from "@/db/schema";
import { authRateLimited, createSession, destroySession, hashPassword, verifyPassword } from "@/lib/auth";
import { loginSchema, signupSchema, type LoginInput, type SignupInput } from "@/lib/schemas";
import type { ActionResult } from "@/lib/shared";

const fieldErrors = (issues: { path: PropertyKey[]; message: string }[]) => Object.fromEntries(issues.map((i) => [String(i.path[0]), i.message]));

export async function signUp(input: SignupInput): Promise<ActionResult> {
  if (browserPreview) return { ok: false, message: "This feature requires the local Lyrista backend." };
  if (await authRateLimited()) return { ok: false, message: "Too many attempts. Try again in a few minutes." };
  const parsed = signupSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Check the highlighted fields.", fieldErrors: fieldErrors(parsed.error.issues) };
  const email = parsed.data.email.toLowerCase();
  try {
    const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    if (existing) return { ok: false, message: "That email already has an account.", fieldErrors: { email: "Already registered — log in instead" } };
    const [user] = await db
      .insert(users)
      .values({ email, name: parsed.data.name, passwordHash: await hashPassword(parsed.data.password) })
      .returning({ id: users.id });
    await createSession(user.id);
    return { ok: true, message: "Account created." };
  } catch {
    return { ok: false, message: "Couldn't create the account. Try again." };
  }
}

export async function logIn(input: LoginInput): Promise<ActionResult> {
  if (browserPreview) return { ok: false, message: "This feature requires the local Lyrista backend." };
  if (await authRateLimited()) return { ok: false, message: "Too many attempts. Try again in a few minutes." };
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Check the highlighted fields.", fieldErrors: fieldErrors(parsed.error.issues) };
  try {
    const [user] = await db.select().from(users).where(eq(users.email, parsed.data.email.toLowerCase())).limit(1);
    const valid = user ? await verifyPassword(parsed.data.password, user.passwordHash) : false;
    if (!user || !valid) return { ok: false, message: "Email or password is wrong." };
    await createSession(user.id);
    return { ok: true, message: "Logged in." };
  } catch {
    return { ok: false, message: "Couldn't log in right now. Try again." };
  }
}

export async function logOut() {
  await destroySession();
  redirect("/");
}
