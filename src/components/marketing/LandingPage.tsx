import type { MouseEvent } from 'react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ElementType, type ReactNode } from "react";
import "./landing.css";
import { ThemeToggle } from "../ThemeToggle";
import { BrandMark } from "../BrandMark";

type LandingPageProps = {
  onDemo: () => void;
  onLogin: () => void;
  onSignup: () => void;
};

// Real figures from the built-in sample business file (720 rows, Jan 24 to Dec 25): the last 12 months of sales.
const SAMPLE_MONTHS = [139805, 154028, 152588, 139584, 185091, 151127, 149646, 170278, 149249, 150261, 156446, 148960];
const SAMPLE_FORECAST = 163500;

const prefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function useInView<T extends Element>(threshold = 0.2) {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") { setSeen(true); return; }
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setSeen(true); io.disconnect(); }
    }, { threshold });
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);
  return [ref, seen] as const;
}

/** Adds the `in` class once the element scrolls into view. */
function Reveal({ as, className = "", children }: { as?: ElementType; className?: string; children: ReactNode }) {
  const Tag = as ?? "div";
  const [ref, seen] = useInView<HTMLElement>();
  return <Tag ref={ref} className={`${className}${seen ? " in" : ""}`}>{children}</Tag>;
}

function CountUp({ to, decimals, prefix = "", suffix = "", play }: { to: number; decimals: number; prefix?: string; suffix?: string; play: boolean }) {
  const final = `${prefix}${to.toFixed(decimals)}${suffix}`;
  const [text, setText] = useState(final);
  useEffect(() => {
    if (!play || prefersReducedMotion()) return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const k = Math.min(1, (now - start) / 1500);
      const eased = 1 - Math.pow(1 - k, 4);
      setText(`${prefix}${(to * eased).toFixed(decimals)}${suffix}`);
      if (k < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [play, to, decimals, prefix, suffix]);
  return <>{text}</>;
}

const Icon = {
  check: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" /><path d="M9 12l2 2 4-4" /></svg>,
  list: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 6h10M10 12h10M10 18h10" /><circle cx="5" cy="6" r="1.2" /><circle cx="5" cy="12" r="1.2" /><circle cx="5" cy="18" r="1.2" /></svg>,
  trend: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17l6-6 4 4 8-8" /><path d="M15 7h6v6" /></svg>,
};

function SalesChart() {
  const geometry = useMemo(() => {
    const W = 800, H = 220, pl = 10, pr = 10, pt = 14, pb = 34, min = 130000, max = 190000;
    const x = (i: number) => pl + (i * (W - pl - pr)) / 12;
    const y = (n: number) => pt + (1 - (n - min) / (max - min)) * (H - pt - pb);
    const pts = SAMPLE_MONTHS.map((n, i) => [x(i), y(n)] as const);
    const path = pts.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`);
    return {
      W, H,
      line: path.join(" "),
      area: `M${path.join(" L")} L${x(11).toFixed(1)},${H - pb} L${x(0)},${H - pb}Z`,
      last: pts[11], fx: x(12), fy: y(SAMPLE_FORECAST),
    };
  }, []);
  const { W, H, line, area, last, fx, fy } = geometry;
  const [ref, seen] = useInView<HTMLDivElement>(0.3);
  return (
    <div ref={ref} className={`lp-chart${seen ? " in" : ""}`}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Monthly sales Jan 2025 to Dec 2025, between £139,584 and £185,091, forecast £163,500 for Jan 2026">
        <defs>
          <linearGradient id="lp-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".2" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        </defs>
        <path className="lp-area" d={area} />
        <polyline className="lp-ln is-draw" pathLength={1400} points={line} />
        <line className="lp-ln lp-fcl" x1={last[0]} y1={last[1]} x2={fx} y2={fy} />
        <circle className="lp-fcd" cx={fx} cy={fy} r="5" />
        <text className="lp-lbl" x="10" y={H - 8}>Jan 25</text>
        <text className="lp-lbl" x={W - 10} y={H - 8} textAnchor="end">Jan 26 (forecast)</text>
      </svg>
    </div>
  );
}

/** A real link that stays in the app on a plain click; new-tab and modified clicks behave as links. */
const inApp = (go: () => void) => (event: MouseEvent) => {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  go();
};

function Wordmark() {
  return <span className="lp-mark"><BrandMark /><b>Verd.</b><i>io</i></span>;
}

export default function LandingPage({ onDemo, onLogin, onSignup }: LandingPageProps) {
  const navRef = useRef<HTMLElement>(null);
  const heroRef = useRef<HTMLElement>(null);
  const glassRef = useRef<HTMLElement>(null);
  const [js, setJs] = useState(false);
  const [ledgerRef, ledgerSeen] = useInView<HTMLUListElement>();

  // Reveal states apply only after mount, so the page is fully visible without scripting.
  useLayoutEffect(() => { setJs(true); }, []);

  useEffect(() => {
    const reduced = prefersReducedMotion();
    let ticking = false;
    const update = () => {
      ticking = false;
      const y = window.scrollY;
      const progress = y / Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      navRef.current?.style.setProperty("--sp", progress.toFixed(4));
      navRef.current?.classList.toggle("is-scrolled", y > 20);
      if (!reduced) heroRef.current?.style.setProperty("--p", Math.min(1, Math.max(0, y / 620)).toFixed(3));
    };
    const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const glass = glassRef.current;
    if (!glass || prefersReducedMotion() || !window.matchMedia("(hover: hover)").matches) return;
    const onMove = (e: PointerEvent) => {
      const r = glass.getBoundingClientRect();
      glass.style.setProperty("--mx", `${e.clientX - r.left}px`);
      glass.style.setProperty("--my", `${e.clientY - r.top}px`);
    };
    glass.addEventListener("pointermove", onMove);
    return () => glass.removeEventListener("pointermove", onMove);
  }, []);

  return (
    <div className={`lp${js ? " is-js" : ""}`}>
      <a className="lp-skip" href="#lp-main">Skip to main content</a>
      <header ref={navRef} className="lp-nav">
        <div className="lp-wrap">
          <a href="/" aria-label="Verd.io home"><Wordmark /></a>
          <nav aria-label="Public navigation" className="lp-nav-links">
            <a href="#how">How it works</a>
            <a href="#numbers">The numbers</a>
            <a href="#free">Early access</a>
          </nav>
          <div className="lp-nav-actions">
            <ThemeToggle />
            <button type="button" className="lp-textbtn" onClick={onLogin}>Log in</button>
            <button type="button" className="lp-pill is-fill is-sm" onClick={onSignup}>Start free</button>
          </div>
        </div>
      </header>

      <main id="lp-main">
        <section ref={heroRef} className="lp-hero">
          <div className="lp-float" aria-hidden="true"><i /><i /><i /><i /></div>
          <div className="lp-wrap lp-hero-copy">
            <h1><span className="lp-line"><span>See what to</span></span><span className="lp-line"><span>do next.</span></span></h1>
            <p className="lp-sub">Upload a sales file. Get a ranked list of actions, with every number traced to your data.</p>
            <div className="lp-cta">
              <a className="lp-pill is-fill" href="/?auth=signup" onClick={inApp(onSignup)}>Start free</a>
              <a className="lp-pill is-ghost" href="/?demo=1" onClick={inApp(onDemo)}>View live demo</a>
            </div>
          </div>
          <div className="lp-stage">
            <figure ref={glassRef} className="lp-glass" aria-label="Verd.io brief for the sample file">
              <div className="lp-top"><span>Your brief</span><span>Data quality 100 of 100</span></div>
              <p className="lp-brief">Re-engage 45 at-risk or lapsed customers.</p>
              <p>Planning estimate of about £42,011, to start this month.</p>
              <SalesChart />
            </figure>
            <p className="lp-src">From the built-in sample file: 720 rows, Jan 24 to Dec 25.</p>
            <ul className="lp-bubbles" aria-label="What Verd.io does">
              <li className="lp-bub"><span className="lp-orb">{Icon.check}</span>Data check</li>
              <li className="lp-bub"><span className="lp-orb">{Icon.list}</span>Ranked actions</li>
              <li className="lp-bub"><span className="lp-orb">{Icon.trend}</span>Forecast</li>
            </ul>
          </div>
        </section>

        <section id="how" className="lp-sec lp-light">
          <div className="lp-wrap">
            <Reveal as="h2" className="lp-fade">Your spreadsheet. <span>Finally readable.</span></Reveal>
            <Reveal as="p" className="lp-lead lp-fade">Three questions every owner has, answered from your own file in minutes.</Reveal>
            <div className="lp-bento">
              <Reveal as="article" className="lp-tile"><span className="lp-orb">{Icon.check}</span><div><h3>Can I trust this file?</h3><p>Rows found, what was left out and why, and a data quality score. Before anything else.</p></div></Reveal>
              <Reveal as="article" className="lp-tile is-dark d1"><span className="lp-orb">{Icon.list}</span><div><h3>What should I do first?</h3><p>Actions ranked by impact, each with a planning estimate and the columns it came from.</p></div></Reveal>
              <Reveal as="article" className="lp-tile d2"><span className="lp-orb">{Icon.trend}</span><div><h3>What happens next month?</h3><p>A forecast built from your own sales history.</p></div></Reveal>
            </div>
          </div>
        </section>

        <section id="numbers" className="lp-sec">
          <div className="lp-wrap">
            <Reveal as="h2" className="lp-fade">The sample file, <span className="lp-soft">in numbers.</span></Reveal>
            <ul ref={ledgerRef} className={`lp-ledger${ledgerSeen ? " in" : ""}`}>
              <li><span>Total sales across 24 months</span><b><CountUp to={3.29} decimals={2} prefix="£" suffix="m" play={ledgerSeen} /></b></li>
              <li><span>Forecast for January 26</span><b><CountUp to={163.5} decimals={1} prefix="£" suffix="k" play={ledgerSeen} /></b></li>
              <li><span>Business health score</span><b><CountUp to={95} decimals={0} play={ledgerSeen} /></b></li>
              <li><span>Rows read, none guessed</span><b><CountUp to={720} decimals={0} play={ledgerSeen} /></b></li>
            </ul>
            <p className="lp-note">Every figure comes from the built-in sample file, not from a customer.</p>
          </div>
        </section>

        <section className="lp-sec lp-light">
          <div className="lp-wrap">
            <Reveal as="h2" className="lp-fade">File to decision. <span>Three steps.</span></Reveal>
            <Reveal as="ol" className="lp-steps">
              <li><b aria-hidden="true">1</b><h3>Upload</h3><p>CSV, Excel, TSV or JSON. One file is enough.</p></li>
              <li><b aria-hidden="true">2</b><h3>Check</h3><p>Confirm the columns Verd.io detected and read the data check.</p></li>
              <li><b aria-hidden="true">3</b><h3>Act</h3><p>Start with the top action. Every figure names its source column.</p></li>
            </Reveal>
          </div>
        </section>

        <section id="free" className="lp-sec lp-final">
          <div className="lp-wrap">
            <Reveal as="h2" className="lp-fade">Free while we are<br />in early access.</Reveal>
            <p className="lp-sub">The full workspace, forecasts, AI Advisor, reports and saved projects. No card. Notice before any paid plan.</p>
            <div className="lp-cta">
              <a className="lp-pill is-fill" href="/?auth=signup" onClick={inApp(onSignup)}>Create free account</a>
              <a className="lp-pill is-ghost" href="/?demo=1" onClick={inApp(onDemo)}>View live demo</a>
            </div>
          </div>
        </section>
      </main>

      <footer className="lp-foot">
        <div className="lp-wrap">
          <Wordmark />
          <div className="lp-foot-actions">
            <button type="button" className="lp-textbtn" onClick={onLogin}>Log in</button>
            <button type="button" className="lp-textbtn" onClick={onSignup}>Create account</button>
          </div>
        </div>
      </footer>
    </div>
  );
}
