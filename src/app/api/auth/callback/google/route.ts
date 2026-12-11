import { and, eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { oauthAccounts, users } from "@/db/schema";
import { createSession } from "@/lib/auth";
import { googleConfig, googleEnabled, GOOGLE_STATE_COOKIE } from "@/lib/google-auth";

export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  if (!googleEnabled()) return Response.json({ error: "Google sign-in is not configured." }, { status: 503 });
  const { client, redirectUri, origin } = googleConfig();
  const fail = () => NextResponse.redirect(new URL("/login?oauth=failed", origin));
  const jar = await cookies();
  const saved = jar.get(GOOGLE_STATE_COOKIE)?.value;
  jar.delete(GOOGLE_STATE_COOKIE);
  try {
    const code = request.nextUrl.searchParams.get("code"), state = request.nextUrl.searchParams.get("state");
    if (!saved || !code || !state) return fail();
    const flow = JSON.parse(saved) as {state: string; verifier: string; nonce: string};
    if (flow.state !== state || !flow.verifier || !flow.nonce) return fail();
    const { tokens } = await client.getToken({code, codeVerifier: flow.verifier, redirect_uri: redirectUri});
    if (!tokens.id_token) return fail();
    const ticket = await client.verifyIdToken({idToken: tokens.id_token, audience: process.env.GOOGLE_CLIENT_ID});
    const p = ticket.getPayload();
    if (!p?.sub || !p.email || p.email_verified !== true || (p as typeof p & {nonce?:string}).nonce !== flow.nonce) return fail();
    const email = p.email.toLowerCase();
    const userId = await db.transaction(async tx => {
      const [linked] = await tx.select({id: oauthAccounts.userId}).from(oauthAccounts).where(and(eq(oauthAccounts.provider, "google"),eq(oauthAccounts.subject,p.sub))).limit(1);
      if (linked) return linked.id;
      const [existing] = await tx.select({id: users.id}).from(users).where(eq(users.email,email)).limit(1);
      if (existing) throw new Error("Existing account must be linked through an authenticated flow");
      const [created] = await tx.insert(users).values({email,name:(p.name || email.split("@")[0]).slice(0,120),passwordHash:"oauth-only"}).returning({id:users.id});
      await tx.insert(oauthAccounts).values({provider:"google",subject:p.sub,userId:created.id});
      return created.id;
    });
    await createSession(userId);
    return NextResponse.redirect(new URL("/workspace",origin));
  } catch {
    return fail();
  }
}
