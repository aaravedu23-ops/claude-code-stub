"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { DashboardPreview } from "@/components/landing/dashboard-preview";
import { Logo, LogoMark } from "@/components/logo";
import { CardFace } from "@/components/stub/card-face";
import { CategoryIcon } from "@/components/stub/category-icon";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CATS, INSIGHT, SLOTS, STATEMENT, TOTALS, usd } from "./sample";
import "./world.css";

/*
 * One continuous world (scroll-craft "continuous world" grammar).
 *
 * A single fixed stage holds every object for the whole page. The only things in
 * document flow are empty track markers, so nothing ever scrolls over the stage
 * and there is no seam. Scroll position t (in viewport-heights) is damped, then
 * every object's transform and opacity are computed from it each frame.
 */

// Legs of the flight, in viewport-heights of scroll.
const LEGS = [
  { key: "stub", label: "Stub", w: 1.2, go: 0 },
  { key: "scan", label: "Scan", w: 1.7, go: 1.8 },
  { key: "quiet", label: "", w: 0.8, go: 3.3 },
  { key: "statement", label: "Statements", w: 2.6, go: 4.45 },
  { key: "insights", label: "Insights", w: 1.4, go: 6.8 },
  { key: "signup", label: "Sign up", w: 1.2, go: 9.9 },
] as const;
const TOTAL = LEGS.reduce((s, l) => s + l.w, 0); // 8.9
const LEG_START = LEGS.map((_, i) => LEGS.slice(0, i).reduce((s, l) => s + l.w, 0));
const MAP = LEGS.map((l, i) => ({ ...l, start: LEG_START[i] })).filter((l) => l.label);

// Copy windows against the whole track [from, to] in viewport-heights.
const WIN = {
  hero: [0, 0.74],
  scan: [1.3, 2.6],
  quiet: [3.05, 3.8],
  stmtA: [3.95, 5.2],
  stmtB: [5.1, 6.3],
  insights: [6.38, 7.3],
  finale: [8.0, TOTAL + 1],
} as const;

// Receipt lines and where on the receipt (0 top, 1 bottom) each field Stub reads sits.
const RECEIPT_LINES: [string, string][] = [
  ["Bananas", "1.29"],
  ["Greek yogurt 32oz", "5.49"],
  ["Sourdough loaf", "4.99"],
  ["Coffee beans", "11.99"],
  ["Spinach", "2.79"],
];
const FIELDS = [
  { k: "Store", v: "Trader Joe's", at: 0.1 },
  { k: "Date", v: "Oct 16, 2026", at: 0.22 },
  { k: "Total", v: "$26.55", at: 0.8 },
  { k: "Card", v: "Everyday •4417", at: 0.9 },
  { k: "Category", v: "Groceries", at: 0.97 },
];

const SHEET_W = 500;
const ROW_H = 34;
const SHEET_HEAD = 64;
const SHEET_H = SHEET_HEAD + ROW_H * STATEMENT.length + 20;
const COL_GAP = 104;
const STACK_BASE = 190;
const BAR_MAX = 230;
const MAX_TOTAL = Math.max(...TOTALS.map((c) => c.total));

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const ease = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const easeOut = (u: number) => 1 - Math.pow(1 - u, 3);
const easeIn = (u: number) => u * u * u;
const span = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const mix = (a: number[], b: number[], u: number) => a.map((x, i) => Math.round(lerp(x, b[i], u)));

const PAPER = [244, 245, 247];
const NIGHT = [11, 17, 34];

export function StubWorld({
  signedIn,
  founderSpots = 0,
  offer = false,
}: {
  signedIn: boolean;
  /** Founding-member spots still open. */
  founderSpots?: number;
  /** Plus can be bought, so show the free-trial offer once the founder spots are gone. */
  offer?: boolean;
}) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current!;
    const $ = <T extends HTMLElement = HTMLElement>(s: string) => root.querySelector<T>(s)!;
    const $$ = <T extends HTMLElement = HTMLElement>(s: string) => [...root.querySelectorAll<T>(s)];

    const stage = $("[data-sc-world]");
    const lens = $(".w-lens");
    const gridInner = $(".w-grid__inner");
    const dust = $$(".w-dust i");
    const o = {
      dash: $("[data-o=dash]"),
      nearReceipt: $("[data-o=near-receipt]"),
      nearCard: $("[data-o=near-card]"),
      scan: $("[data-o=scan]"),
      scanBeam: $("[data-o=scan-beam]"),
      form: $("[data-o=form]"),
      stmt: $("[data-o=stmt]"),
      sheet: $("[data-o=sheet]"),
      sheetBeam: $("[data-o=sheet-beam]"),
      ticket: $("[data-o=ticket]"),
    };
    const marks = $$("[data-mark]");
    const fields = $$("[data-field]");
    const rows = $$("[data-row]");
    const bars = $$("[data-bar]");
    const colLabels = $$("[data-col-label]");
    const copy = $$<HTMLElement>("[data-sc-copy]");
    const scrim = $(".w-scrim");
    const mapItems = $$<HTMLButtonElement>("[data-map]");
    const markers = $$("[data-leg]");

    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const finePointer = matchMedia("(hover: hover) and (pointer: fine)");

    // Seed the dust once, deterministically, so server and client agree and every visit looks the same.
    const seeds = dust.map((_, i) => {
      const r = (n: number) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
      return { x: (r(1) - 0.5) * 2400, y: (r(2) - 0.5) * 1500, z: r(3) * 3200, s: 1 + r(4) * 2 };
    });

    let W = innerWidth;
    let H = innerHeight;
    let mobile = W < 760;
    let S = 1;
    let t = scrollY / H;
    let mx = 0;
    let my = 0;
    let tmx = 0;
    let tmy = 0;
    let raf = 0;
    let lastMap = -1;
    let lastGround = "";

    const measure = () => {
      W = innerWidth;
      H = innerHeight;
      mobile = W < 760;
      S = clamp(Math.min(W / 1440, H / 900), 0.62, 1.2);
      root.style.setProperty("--vh-px", `${H / 100}px`);
      markers.forEach((m) => (m.style.height = `${parseFloat(m.dataset.leg!) * H}px`));
    };

    const vis = (el: HTMLElement, op: number) => {
      el.style.opacity = op.toFixed(3);
      el.style.visibility = op < 0.005 ? "hidden" : "visible";
    };

    /** Approach from the fog, rest with a slow push-in, then fly past the lens. */
    const depth = (a0: number, a1: number, d0: number | null, d1: number | null, push = 110, ez = easeOut) => {
      const end = d0 ?? TOTAL + 1;
      if (reduced.matches) {
        const fin = a1 <= a0 ? 1 : span(t, a0, a1);
        const fout = d0 == null || d1 == null ? 1 : 1 - span(t, d0, d1);
        return { z: 0, op: Math.min(fin, fout) };
      }
      if (t < a0) return { z: -2600, op: 0 };
      if (t < a1) {
        const u = ez(span(t, a0, a1));
        return { z: lerp(-2600, 0, u), op: clamp(u * 1.6) };
      }
      if (d0 == null || d1 == null || t < d0) return { z: push * span(t, a1, end), op: 1 };
      const u = easeIn(span(t, d0, d1));
      return { z: lerp(push, 950, u), op: 1 - clamp((u - 0.35) / 0.65) };
    };

    const place = (el: HTMLElement, x: number, y: number, z: number, s: number, op: number, extra = "") => {
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) scale(${s.toFixed(4)}) ${extra}`;
      vis(el, op);
    };

    const frame = () => {
      raf = 0;
      const target = scrollY / H;
      const damp = reduced.matches ? 1 : 0.12;
      t += (target - t) * damp;
      if (Math.abs(target - t) < 0.0004) t = target;
      const pointerOn = finePointer.matches && !reduced.matches;
      mx += ((pointerOn ? tmx : 0) - mx) * 0.08;
      my += ((pointerOn ? tmy : 0) - my) * 0.08;

      const vw = W / 100;
      const vh = H / 100;
      const R = reduced.matches;

      // Ground: paper, into the night for the statement, and back to paper for the close.
      const d = ease(span(t, 2.45, 3.1)) * (1 - ease(span(t, 7.15, 7.95)));
      const g = mix(PAPER, NIGHT, d);
      root.style.setProperty("--w-ground", `rgb(${g.join(",")})`);
      root.style.setProperty("--w-d", d.toFixed(3));
      const ground = d > 0.5 ? "dark" : "light";
      if (ground !== lastGround) {
        root.dataset.ground = ground;
        lastGround = ground;
      }

      lens.style.transform = `rotateX(${(my * -1.2).toFixed(3)}deg) rotateY(${(mx * 1.8).toFixed(3)}deg)`;

      // Floor grid and dust travel at one constant speed: the camera never changes pace.
      const travel = R ? 0 : t * 520;
      gridInner.style.transform = `translate3d(0, ${(travel % 80).toFixed(1)}px, 0)`;
      dust.forEach((p, i) => {
        const sd = seeds[i];
        const z = ((sd.z + travel * 1.4) % 3200) - 2800;
        const near = clamp((z + 2800) / 900) * (1 - clamp((z - 100) / 300));
        p.style.transform = `translate3d(${sd.x}px, ${sd.y}px, ${z.toFixed(1)}px) scale(${sd.s})`;
        p.style.opacity = (near * lerp(0.28, 0.4, d)).toFixed(3);
      });

      // Leg 1: the real dashboard rises and flattens under the headline, then flies past.
      {
        const { z, op } = depth(-1, -1, 0.45, 1.5, 60);
        const rise = R ? 0 : ease(span(t, 0.08, 0.8));
        const s = mobile ? 0.4 : 0.92 * S;
        const y = mobile ? lerp(31, 8, rise) * vh : lerp(43, 9, rise) * vh;
        place(o.dash, 0, y, z, s, op, `rotateX(${lerp(26, 0, rise).toFixed(2)}deg)`);
      }
      {
        const near = depth(-1, -1, 0, 0.85, 0);
        place(o.nearReceipt, (mobile ? -40 : -36) * vw, (mobile ? 36 : 10) * vh, 240 + near.z, (mobile ? 0.5 : 0.9) * S, near.op, "rotate(-9deg)");
        place(o.nearCard, (mobile ? 38 : 35) * vw, (mobile ? 40 : 22) * vh, 160 + near.z, (mobile ? 0.5 : 0.85) * S, near.op, "rotate(8deg)");
      }

      // Leg 2: a receipt arrives and the light bar reads it. The form fills as each field is passed.
      {
        const { z, op } = depth(0.55, 1.35, 2.5, 3.15);
        const s = mobile ? 0.72 : S;
        place(o.scan, mobile ? 0 : -16 * vw, mobile ? -17 * vh : 1 * vh, z, s, op);
        const bp = R ? 1 : span(t, 1.5, 2.25);
        o.scanBeam.style.transform = `translate3d(0, ${(bp * 360).toFixed(1)}px, 0)`;
        vis(o.scanBeam, R ? 0 : clamp(bp * 12) * (1 - clamp((bp - 0.94) * 16)));
        marks.forEach((m) => m.classList.toggle("is-read", bp >= parseFloat(m.dataset.mark!)));
        vis(o.form, R ? 1 : clamp(bp * 10));
        fields.forEach((f) => {
          const u = R ? 1 : span(bp, parseFloat(f.dataset.field!), parseFloat(f.dataset.field!) + 0.06);
          f.style.opacity = u.toFixed(3);
          f.style.transform = `translate3d(0, ${((1 - u) * 6).toFixed(1)}px, 0)`;
        });
      }

      // Legs 4 and 5: the statement. Seen far off in the quiet, it arrives, the bar reads it line by
      // line, each read line lifts off as data, then every line flies into its category and becomes a bar.
      let sortAvg = 0;
      let bp2 = 0;
      let bp3 = 0;
      {
        const { z, op } = depth(R ? 3.75 : 2.95, R ? 4.1 : 4.0, 7.2, 7.95, 90, ease);
        const s = mobile ? 0.58 : S;
        const land = R ? 1 : ease(span(t, 3.2, 4.0));
        place(o.stmt, mobile ? 0 : 18 * vw * land, (mobile ? -15 : 0) * vh + (1 - land) * 14 * vh, z, s, op * (R ? 1 : lerp(0.55, 1, land)));

        const rowsTop = -SHEET_H / 2 + SHEET_HEAD;
        bp2 = R ? 1 : span(t, 4.15, 5.0);
        const beamY = rowsTop + bp2 * ROW_H * STATEMENT.length;
        o.sheetBeam.style.transform = `translate3d(0, ${beamY.toFixed(1)}px, 0)`;
        vis(o.sheetBeam, R ? 0 : clamp(bp2 * 14) * (1 - clamp((bp2 - 0.95) * 20)));

        const paper = R ? 1 - span(t, 5.3, 5.6) : 1 - span(t, 5.08, 5.3);
        vis(o.sheet, paper);
        bp3 = R ? span(t, 5.65, 5.95) : ease(span(t, 6.35, 6.9));

        rows.forEach((row, i) => {
          const y0 = rowsTop + ROW_H * i + ROW_H / 2;
          const read = R ? 1 : clamp((beamY - (y0 - ROW_H / 2)) / ROW_H);
          const sp = R ? 0 : ease(span(t, 5.12 + i * 0.035, 5.7 + i * 0.035));
          sortAvg += sp / rows.length;
          const { col, k } = SLOTS[i];
          const x1 = (col - 2) * COL_GAP;
          const y1 = STACK_BASE - k * ROW_H;
          const lift = read * 46 * (1 - sp);
          const x = lerp(0, x1, sp);
          const y = lerp(y0, y1, sp) - Math.sin(sp * Math.PI) * 60;
          const zz = lift + Math.sin(sp * Math.PI) * 140;
          row.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${zz.toFixed(1)}px)`;
          row.style.setProperty("--read", read.toFixed(3));
          row.style.setProperty("--sp", sp.toFixed(3));
          const rowOp = R ? paper : 1 - bp3;
          vis(row, rowOp);
        });

        bars.forEach((b) => {
          b.style.transform = `scaleY(${Math.max(0.001, bp3).toFixed(4)})`;
          vis(b, R ? bp3 : clamp(bp3 * 4));
        });
        colLabels.forEach((l) => {
          const u = R ? bp3 : span(t, 5.55, 5.95);
          l.style.opacity = u.toFixed(3);
          l.style.setProperty("--bp3", bp3.toFixed(3));
        });
      }

      // Leg 6: the ticket stub arrives in the light and holds. The sign-up sits on it.
      {
        const { z, op } = depth(7.15, 8.05, null, null, 24);
        const s = mobile ? 1 : S;
        place(o.ticket, 0, mobile ? 1 * vh : 1 * vh, z, s, op);
      }

      // Copy layer: windows with a plateau, translate capped at 4vh across each window.
      let scrimOp = 0;
      copy.forEach((el) => {
        const key = el.dataset.win as keyof typeof WIN;
        const [a, b] = WIN[key];
        let op: number;
        let y: number;
        if (key === "hero") {
          op = 1 - span(t, 0.1, 0.45);
          y = R ? 0 : -2 * vh * span(t, 0, b);
        } else if (key === "finale") {
          op = span(t, a, a + 0.4);
          y = R ? 0 : 2 * vh * (1 - op);
        } else {
          const r = (b - a) * 0.3;
          op = Math.min(span(t, a, a + r), span(t, b, b - r));
          y = R ? 0 : lerp(2, -2, span(t, a, b)) * vh;
        }
        el.style.opacity = op.toFixed(3);
        el.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
        el.style.pointerEvents = op > 0.5 ? "auto" : "none";
        if (key !== "hero" && key !== "finale") scrimOp = Math.max(scrimOp, op);
      });
      scrim.style.opacity = mobile ? scrimOp.toFixed(3) : "0";

      // Map: current waypoint.
      let cur = 0;
      MAP.forEach((m, i) => {
        if (t + 0.35 >= m.start) cur = i;
      });
      if (cur !== lastMap) {
        mapItems.forEach((b, i) => b.setAttribute("aria-current", i === cur ? "step" : "false"));
        root.style.setProperty("--w-map", String(cur));
        lastMap = cur;
      }
      root.style.setProperty("--w-progress", clamp(t / TOTAL).toFixed(4));

      // What actually paints, rounded, for the verification harness.
      stage.dataset.scVerifyState = [d, o.dash.style.opacity, o.scan.style.transform.match(/, (-?[\d.]+)px\)/)?.[1] ?? 0, o.scan.style.opacity, bp2, sortAvg, bp3, o.ticket.style.opacity, o.ticket.style.transform.match(/, (-?[\d.]+)px\)/)?.[1] ?? 0, t > 1.5 && t < 2.25 ? span(t, 1.5, 2.25) : 0]
        .map((v) => (+v).toFixed(2))
        .join("|");
      stage.dataset.scVerifyHold = t >= (R ? 8.4 : TOTAL - 0.05) ? "true" : "false";

      if (t !== target || Math.abs(mx - tmx) > 0.001 || Math.abs(my - tmy) > 0.001) request();
    };

    const request = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    const onResize = () => {
      measure();
      request();
    };
    const onPointer = (e: PointerEvent) => {
      tmx = (e.clientX / W - 0.5) * 2;
      tmy = (e.clientY / H - 0.5) * 2;
      request();
    };
    // Keyboard: tabbing into a copy block brings its window on screen.
    const onFocus = (e: FocusEvent) => {
      const block = (e.target as HTMLElement).closest<HTMLElement>("[data-sc-copy]");
      if (!block) return;
      const [a, b] = WIN[block.dataset.win as keyof typeof WIN];
      const at = block.dataset.win === "finale" ? TOTAL : block.dataset.win === "hero" ? 0 : (a + b) / 2;
      if (Math.abs(scrollY / H - at) > 0.2) scrollTo({ top: at * H, behavior: "instant" as ScrollBehavior });
    };

    measure();
    t = scrollY / H;
    frame();
    // Re-measure once fonts and the window have settled (a 0px track is a silent failure).
    addEventListener("load", onResize);
    document.fonts?.ready.then(onResize);
    addEventListener("scroll", request, { passive: true });
    addEventListener("resize", onResize);
    addEventListener("pointermove", onPointer, { passive: true });
    root.addEventListener("focusin", onFocus);
    reduced.addEventListener("change", request);
    document.documentElement.classList.add("sc-ready");

    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("load", onResize);
      removeEventListener("scroll", request);
      removeEventListener("resize", onResize);
      removeEventListener("pointermove", onPointer);
      root.removeEventListener("focusin", onFocus);
      reduced.removeEventListener("change", request);
      document.documentElement.classList.remove("sc-ready");
    };
  }, []);

  const go = (at: number) => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    scrollTo({ top: at * innerHeight, behavior: reduce ? "auto" : "smooth" });
  };

  const ctaHref = signedIn ? "/overview" : "/sign-in?mode=signup";
  const ctaLabel = signedIn ? "Open Stub" : "Create account";

  return (
    <div ref={rootRef} className="w-root" data-ground="light">
      <header className="w-bar">
        <Link href="/" className="w-bar__logo" aria-label="Stub home">
          <Logo />
        </Link>
        {signedIn ? (
          <Link href="/overview" className="w-bar__link">
            Open Stub
          </Link>
        ) : (
          <Link href="/sign-in" className="w-bar__link">
            Sign in
          </Link>
        )}
      </header>

      <nav className="w-map" aria-label="Jump to">
        <ol>
          {MAP.map((m) => (
            <li key={m.key}>
              <button type="button" data-map onClick={() => go(m.go)} aria-current="false">
                <span className="w-map__tick" aria-hidden />
                <span className="w-map__label">{m.label}</span>
              </button>
            </li>
          ))}
        </ol>
        <span className="w-map__rail" aria-hidden>
          <span className="w-map__fill" />
        </span>
      </nav>

      {/* The world. Decorative: everything it shows is also said in the copy layer. */}
      <div className="w-stage" data-sc-world aria-hidden="true">
        <div className="w-ground" />
        <div className="w-grid">
          <div className="w-grid__inner" />
        </div>
        <div className="w-lens">
          <div className="w-dust">
            {Array.from({ length: 40 }, (_, i) => (
              <i key={i} />
            ))}
          </div>

          {/* Leg 1 */}
          <div className="w-obj" data-o="dash">
            <div className="w-device">
              <div className="w-device__screen">
                <DashboardPreview />
              </div>
            </div>
          </div>
          <div className="w-obj" data-o="near-receipt">
            <div className="w-mini-receipt receipt-edge">
              <p className="font-semibold">BLUE BOTTLE</p>
              <p>Oct 05 · 8:12 AM</p>
              <p className="w-mini-receipt__total">
                <span>TOTAL</span>
                <span>$6.75</span>
              </p>
            </div>
          </div>
          <div className="w-obj" data-o="near-card">
            <CardFace nickname="Everyday" issuer="Harbor Credit Union" network="Mastercard" last4="4417" color="#2F45C5" size="sm" className="w-[300px]" />
          </div>

          {/* Leg 2 */}
          <div className="w-obj" data-o="scan">
            <div className="w-receipt receipt-edge">
              <p className="text-center text-sm font-semibold text-foreground">
                <span data-mark="0.1" className="w-mark">
                  TRADER JOE&apos;S
                </span>
              </p>
              <p className="mt-1 text-center">Store #552</p>
              <p className="mt-1 text-center">
                <span data-mark="0.22" className="w-mark">
                  10/16/2026
                </span>{" "}
                6:42 PM
              </p>
              <div className="mt-4 flex flex-col gap-0.5">
                {RECEIPT_LINES.map(([n, p]) => (
                  <p key={n} className="flex justify-between">
                    <span>{n}</span>
                    <span>{p}</span>
                  </p>
                ))}
              </div>
              <p className="mt-3 flex justify-between border-t border-dashed border-foreground/25 pt-2 font-semibold text-foreground">
                <span>TOTAL</span>
                <span data-mark="0.8" className="w-mark">
                  $26.55
                </span>
              </p>
              <p className="mt-1 flex justify-between">
                <span>MASTERCARD</span>
                <span data-mark="0.9" className="w-mark">
                  **** 4417
                </span>
              </p>
              <div className="w-beam" data-o="scan-beam" />
            </div>
            <div className="w-form" data-o="form">
              <p className="w-form__head">Filled in from your receipt</p>
              <dl>
                {FIELDS.map((f) => (
                  <div key={f.k} data-field={f.at} className="w-form__row">
                    <dt>{f.k}</dt>
                    <dd>{f.v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>

          {/* Legs 4 and 5 */}
          <div className="w-obj" data-o="stmt">
            <div className="w-sheet" data-o="sheet" style={{ width: SHEET_W, height: SHEET_H, left: -SHEET_W / 2, top: -SHEET_H / 2 }}>
              <div className="w-sheet__head">
                <span>Northline Bank · Checking ••4417</span>
                <span>Sample statement · October 2026</span>
              </div>
            </div>
            <div className="w-beam w-beam--wide" data-o="sheet-beam" style={{ width: SHEET_W + 60, left: -(SHEET_W + 60) / 2, top: 0 }} />
            {STATEMENT.map((r, i) => {
              const cat = CATS.find((c) => c.key === r.cat)!;
              return (
                <div key={i} className="w-row" data-row style={{ ["--c" as string]: cat.color, width: SHEET_W, left: -SHEET_W / 2, top: -ROW_H / 2, height: ROW_H }}>
                  <div className="w-row__paper">
                    <span className="w-row__date">{r.date}</span>
                    <span className={cn("w-row__merchant", r.matched && "is-matched")}>{r.merchant}</span>
                    <span className="w-row__tag">{r.matched ? "Matched your receipt" : cat.name}</span>
                    <span className={cn("w-row__amt", r.amount < 0 && "is-back")}>{usd(r.amount)}</span>
                  </div>
                  <div className={cn("w-row__chip", r.amount < 0 && "is-back")}>{usd(r.amount)}</div>
                </div>
              );
            })}
            {TOTALS.map((c, i) => (
              <div key={c.key}>
                <div
                  className="w-bar-col"
                  data-bar
                  style={{
                    ["--c" as string]: c.color,
                    height: Math.max(8, (c.total / MAX_TOTAL) * BAR_MAX),
                    transform: "scaleY(0)",
                    left: (i - 2) * COL_GAP - 46,
                    top: STACK_BASE + ROW_H / 2 - Math.max(8, (c.total / MAX_TOTAL) * BAR_MAX),
                  }}
                />
                <div
                  className="w-col-label"
                  data-col-label
                  style={{
                    left: (i - 2) * COL_GAP - 50,
                    top: STACK_BASE + ROW_H / 2 + 10,
                    ["--h" as string]: `${Math.max(8, (c.total / MAX_TOTAL) * BAR_MAX)}px`,
                  }}
                >
                  <span className="w-col-label__total">{usd(c.total)}</span>
                  <CategoryIcon icon={c.icon} color={c.color} size="sm" className="rounded-full" />
                  <span>{c.name}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Leg 6 */}
          <div className="w-obj" data-o="ticket">
            <div className="w-ticket">
              <div className="w-ticket__stub">
                <LogoMark className="size-9" />
                <span>Stub</span>
              </div>
              <div className="w-ticket__main" />
            </div>
          </div>
        </div>
      </div>

      {/* The copy. Real headings and links, in reading order, over the world. */}
      <main className="w-copy" data-sc-world-copy>
        <div className="w-scrim" aria-hidden />

        <section className="w-c w-c--hero is-light" data-sc-copy data-win="hero">
          <h1>Every receipt, sorted.</h1>
          <p>Snap a receipt or import a bank statement. Stub sorts it and shows you where your money went.</p>
          <div className="w-c__actions">
            <Link href={ctaHref} className={cn(buttonVariants({ size: "lg" }))}>
              {ctaLabel}
            </Link>
            <button type="button" className={cn(buttonVariants({ size: "lg", variant: "ghost" }))} onClick={() => go(1.8)}>
              See how it works
            </button>
          </div>
        </section>

        <section className="w-c w-c--trail is-light" data-sc-copy data-win="scan">
          <h2>Snap it. Stub reads it.</h2>
          <ol className="w-steps">
            <li>
              <b>Take a photo</b> of a receipt or a return slip.
            </li>
            <li>
              <b>Check what it found:</b> store, date, total, card and category. Change anything you like.
            </li>
            <li>
              <b>Save.</b> It lands in the right month, and you can still edit it later.
            </li>
          </ol>
        </section>

        <section className="w-c w-c--mid is-dark" data-sc-copy data-win="quiet">
          <h2>One receipt is easy. What about the whole month?</h2>
        </section>

        <section className="w-c w-c--lead is-dark" data-sc-copy data-win="stmtA">
          <h2>Drop in your bank statement.</h2>
          <p>PDF, CSV or Excel, straight from your bank. Every line becomes a sorted expense.</p>
        </section>

        <section className="w-c w-c--lead is-dark" data-sc-copy data-win="stmtB">
          <h2>Nothing counts twice.</h2>
          <p>
            Each line is checked against your receipts, the expenses you added by hand and earlier imports. Returns link back to what
            you bought.
          </p>
        </section>

        <section className="w-c w-c--lead is-dark" data-sc-copy data-win="insights">
          <h2>On the 1st, a read on your month.</h2>
          <p className="w-c__quote">&ldquo;{INSIGHT}&rdquo;</p>
          <p className="w-c__fine">From the sample statement above. Yours comes by email and in the app.</p>
        </section>

        <section className="w-c w-c--finale is-light" data-sc-copy data-win="finale">
          <h2>Start with the receipt in your pocket.</h2>
          <p>Sign up with an email and password. Adding a card and your first expense takes about a minute.</p>
          {!signedIn && founderSpots > 0 ? (
            <p className="w-c__founder">
              The first 50 accounts get Stub Plus free, for good. {founderSpots === 1 ? "1 spot left." : `${founderSpots} spots left.`}
            </p>
          ) : !signedIn && offer ? (
            <p className="w-c__founder">Try Stub Plus free for 7 days. Your first year is $30.</p>
          ) : null}
          <div className="w-c__actions">
            <Link href={ctaHref} className={cn(buttonVariants({ size: "lg" }))}>
              {ctaLabel}
            </Link>
            {!signedIn && (
              <Link href="/sign-in" className={cn(buttonVariants({ size: "lg", variant: "ghost" }))}>
                Sign in
              </Link>
            )}
          </div>
          <p className="w-c__fine">
            Stub stores only the last four digits of your cards. <Link href="/terms">Terms</Link> · <Link href="/privacy">Privacy</Link> ·{" "}
            <Link href="/refunds">Refunds</Link>
          </p>
        </section>
      </main>

      {/* The scroll track: empty markers, one per leg, plus one viewport for the last leg to land in. */}
      <div className="w-track" aria-hidden>
        {LEGS.map((l) => (
          <div key={l.key} data-sc-act="flow" data-leg={l.w} style={{ height: `${l.w * 100}vh` }} />
        ))}
        <div data-sc-act="flow" data-leg={1} style={{ height: "100vh" }} />
      </div>
    </div>
  );
}
