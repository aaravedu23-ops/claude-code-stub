import "server-only";

/** Site owners, from ADMIN_EMAILS (comma separated) in the environment. Nobody is an admin when it's unset. */
export const ADMINS = (process.env.ADMIN_EMAILS ?? "")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

export function isAdmin(email: string | null | undefined) {
  return !!email && ADMINS.includes(email.toLowerCase());
}
