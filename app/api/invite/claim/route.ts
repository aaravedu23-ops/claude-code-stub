import { cookies } from "next/headers";
import { claimInvite, INVITE_COOKIE } from "@/lib/invites";
import { getSession } from "@/lib/session";

/** Called once right after sign-up when the visitor came from an invite link. */
export async function POST() {
  const session = await getSession();
  if (!session) return Response.json({ error: "Sign in first." }, { status: 401 });
  const jar = await cookies();
  const code = jar.get(INVITE_COOKIE)?.value;
  jar.delete(INVITE_COOKIE);
  const claimed = code ? await claimInvite(session.user.id, code).catch((err) => (console.error("Invite claim failed", err), false)) : false;
  return Response.json({ claimed });
}
