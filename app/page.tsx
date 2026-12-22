import { StubWorld } from "@/components/landing/world/stub-world";
import { founderSpotsLeft } from "@/lib/plan";
import { getSession } from "@/lib/session";
import { billingEnabled } from "@/lib/stripe";

// Holds the readable fallback page back while the world starts. If the world has not started
// after 2.5s (scripts blocked or failed), the copy is shown as a normal page instead of a blank one.
const WAIT = `(function(){var h=document.documentElement;h.classList.add("w-wait");setTimeout(function(){if(!h.classList.contains("sc-ready"))h.classList.remove("w-wait")},2500)})();`;

export default async function Home() {
  const [session, spots] = await Promise.all([getSession(), founderSpotsLeft().catch(() => 0)]);
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: WAIT }} />
      <StubWorld signedIn={Boolean(session)} founderSpots={spots} offer={billingEnabled} />
    </>
  );
}
