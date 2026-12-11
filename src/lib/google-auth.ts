import { OAuth2Client } from "google-auth-library";
import { site } from "@/lib/site";
import { databaseEnabled } from "@/lib/preview-mode";

export const GOOGLE_STATE_COOKIE = "lyrista_google_oauth";
export function googleEnabled() {
  return databaseEnabled && Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}
export function googleConfig() {
  if (!googleEnabled()) throw new Error("Google sign-in is not configured");
  const origin = new URL(process.env.LYRISTA_AUTH_ORIGIN || site.url).origin;
  if (!["https://lyrista-lime.vercel.app", "https://lyrista.ombre.work", "https://lyristha.ombre.work", "http://localhost:3000"].includes(origin)) throw new Error("Unapproved OAuth origin");
  const redirectUri = origin + "/api/auth/callback/google";
  return { origin, redirectUri, secure: origin.startsWith("https:"), client: new OAuth2Client(process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET, redirectUri) };
}
