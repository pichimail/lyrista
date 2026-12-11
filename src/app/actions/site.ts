"use server";

import { db } from "@/db";
import { browserPreview } from "@/lib/preview-mode";
import { contactMessages, docFeedback, subscribers } from "@/db/schema";
import { contactSchema, newsletterSchema, type ContactInput, type NewsletterInput } from "@/lib/schemas";
import type { ActionResult } from "@/lib/shared";

export async function subscribe(input: NewsletterInput): Promise<ActionResult> {
  if (browserPreview) return { ok: false, message: "This feature requires the local Lyrista backend." };
  const parsed = newsletterSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Enter a valid email" };
  try {
    const rows = await db
      .insert(subscribers)
      .values({ email: parsed.data.email.toLowerCase(), source: parsed.data.source ?? "footer" })
      .onConflictDoNothing({ target: subscribers.email })
      .returning({ id: subscribers.id });
    return { ok: true, message: rows.length ? "Subscribed." : "Already subscribed." };
  } catch {
    return { ok: false, message: "Couldn't save that. Try again." };
  }
}

export async function sendContact(input: ContactInput): Promise<ActionResult> {
  if (browserPreview) return { ok: false, message: "This feature requires the local Lyrista backend." };
  const parsed = contactSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors = Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message]));
    return { ok: false, message: "Check the highlighted fields.", fieldErrors };
  }
  const { name, email, topic, message, website } = parsed.data;
  // Honeypot filled: drop silently so bots learn nothing. Nothing is stored.
  if (website) return { ok: true, message: "Sent." };
  try {
    const [row] = await db.insert(contactMessages).values({ name, email: email.toLowerCase(), topic, message }).returning({ id: contactMessages.id });
    return { ok: true, message: "Sent. Reply within two working days.", ref: `MSG-${String(row.id).padStart(5, "0")}` };
  } catch {
    return { ok: false, message: "Couldn't send right now. Try again in a minute." };
  }
}

export async function rateDoc(slug: string, helpful: boolean): Promise<ActionResult> {
  if (browserPreview) return { ok: false, message: "This feature requires the local Lyrista backend." };
  try {
    await db.insert(docFeedback).values({ slug: slug.slice(0, 120) || "index", helpful });
    return { ok: true, message: "Thanks." };
  } catch {
    return { ok: false, message: "Couldn't record that." };
  }
}
