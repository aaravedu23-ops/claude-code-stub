import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";

/** Marks the Free-or-Plus step as done so it doesn't show again. */
export async function POST() {
  const session = await getSession();
  if (!session) return Response.json({ error: "Sign in first." }, { status: 401 });
  await prisma.user.update({ where: { id: session.user.id }, data: { planChosen: true } });
  return Response.json({ ok: true });
}
