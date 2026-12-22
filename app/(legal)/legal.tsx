/** Where people reach Stub. Set SUPPORT_EMAIL in the environment. */
export function Contact() {
  const email = process.env.SUPPORT_EMAIL;
  return email ? <a href={`mailto:${email}`}>{email}</a> : <>the contact address in any email from Stub</>;
}

export const UPDATED = "December 21, 2026";
