import { NextResponse } from "next/server";
import { INVITE_CODE, INVITE_COOKIE } from "@/lib/invites";

/** An invite link: remembers who invited this visitor, then opens sign-up. */
export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  // Stay on the host the link was opened on, so the invite cookie comes along.
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto") ?? new URL(request.url).protocol.replace(":", "");
  const res = NextResponse.redirect(new URL("/sign-in?mode=signup", host ? `${proto}://${host}` : request.url));
  const clean = code.toLowerCase();
  if (INVITE_CODE.test(clean)) {
    res.cookies.set(INVITE_COOKIE, clean, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 7 * 24 * 60 * 60, path: "/" });
  }
  return res;
}
