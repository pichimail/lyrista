import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** Session probe for the marketing header. Always 200: being signed out is not an error. */
export async function GET() {
  const user = await getCurrentUser();
  return Response.json({ user: user ? { name: user.name, email: user.email } : null }, { headers: { "Cache-Control": "no-store" } });
}
