import { randomBytes, createHash } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { googleConfig, googleEnabled, GOOGLE_STATE_COOKIE } from "@/lib/google-auth";

export const dynamic = "force-dynamic";
export async function GET() {
  if (!googleEnabled()) return Response.json({ error: "Google sign-in is not configured." }, { status: 503 });
  const { redirectUri, secure } = googleConfig();
  const state = randomBytes(32).toString("base64url");
  const verifier = randomBytes(48).toString("base64url");
  const nonce = randomBytes(32).toString("base64url");
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({client_id: process.env.GOOGLE_CLIENT_ID!, redirect_uri: redirectUri, response_type: "code", scope: "openid email profile", state, nonce, code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256", prompt: "select_account"}).toString();
  (await cookies()).set(GOOGLE_STATE_COOKIE, JSON.stringify({state, verifier, nonce}), {httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 600});
  return NextResponse.redirect(url);
}
