"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CupStop, Guard, Heart, type Pose, useIdle } from "./guard";
import { Track, Train } from "./train";
import { LinkButton, Wordmark } from "./ui";

/** Each step is a train ticket. Its two halves climb from the left and the right, like the legs of an A, and join at the top. `at` is the scroll position where it rests. */
const STEPS: { title: string; text: string; pose: Pose; at: number; ticket: string; stub: string; next: string }[] = [
  { title: "Answer a few odd questions", text: "What you'd pack in a mystery briefcase says more than a bio.", pose: "typing", at: 0.22, ticket: "bg-signal", stub: "bg-[#fbd9b0]", next: "One match" },
  { title: "Get one match at a time", text: "No swiping. If nobody fits yet, we keep looking.", pose: "match", at: 0.45, ticket: "bg-green", stub: "bg-[#fbd0d0]", next: "Coffee" },
  { title: "Meet for coffee", text: "Pick a slot at a partner café and get a discount voucher.", pose: "drinking", at: 0.68, ticket: "bg-espresso", stub: "bg-[#cfe6dd]", next: "Your first date" },
];
const REACH = 0.17; // how far from `at` a ticket starts to rise, and is gone again
const START = 0.09; // when the headline has left
const FINALE = 0.82;
const ARRIVE = 0.92; // when the trains meet
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** 1 is below the stage, 0 is at rest and -1 has left at the top. Tickets pause in the middle so they can be read. */
function ticketPosition(p: number, at: number) {
  const t = clamp((at - p) / REACH, -1, 1);
  const moved = Math.max(0, Math.abs(t) - 0.4) / 0.6;
  return Math.sign(t) * moved * moved * (3 - 2 * moved);
}

/**
 * The landing page's opening: your train and your match's train close in on one café as the page scrolls.
 * On a computer they also lean towards the mouse, and their headlights follow it.
 */
export function Meeting() {
  const section = useRef<HTMLElement>(null);
  const [stop, setStop] = useState(-1); // -1 is the headline, then one for each ticket, then the finale
  const [met, setMet] = useState(false);
  const cold = useIdle();

  useEffect(() => {
    const el = section.current!;
    const set = (name: string, value: string | number) => el.style.setProperty(name, String(value));
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      set("--p", 1);
      set("--finale", 1);
      const still = requestAnimationFrame(() => setMet(true));
      return () => cancelAnimationFrame(still);
    }
    let frame = 0;
    let p = -1;
    let lean = 0;
    let mouse: { x: number; y: number } | null = null;

    function tick() {
      frame = 0;
      const box = el.getBoundingClientRect();
      const target = clamp(-box.top / (box.height - window.innerHeight), 0, 1);
      const wanted = mouse ? (mouse.x / window.innerWidth - 0.5) * 60 : 0;
      p = p < 0 ? target : p + (target - p) * 0.14; // trains are heavy: they ease in and out
      lean += (wanted - lean) * 0.08;
      if (Math.abs(target - p) < 0.0005) p = target;
      const ride = Math.min(1, p / ARRIVE);
      set("--p", ride.toFixed(4));
      set("--away", clamp(p / START, 0, 1).toFixed(3));
      set("--finale", clamp((p - FINALE) / 0.08, 0, 1).toFixed(3));
      set("--lean", `${(lean * (1 - ride)).toFixed(1)}px`);
      el.querySelectorAll<HTMLElement>("[data-ticket]").forEach((ticket, i) => ticket.style.setProperty("--y", ticketPosition(p, STEPS[i].at).toFixed(3)));
      el.querySelectorAll<HTMLElement>("[data-train]").forEach((train) => {
        const r = train.getBoundingClientRect();
        const left = train.dataset.train === "left";
        const x = left ? r.right : r.left;
        const ahead = mouse ? Math.max(40, left ? mouse.x - x : x - mouse.x) : 1;
        const angle = mouse ? (Math.atan2(mouse.y - (r.top + r.height / 2), ahead) * 180) / Math.PI : 0;
        train.style.setProperty("--beam", `${clamp(angle, -24, 12).toFixed(1)}deg`);
      });
      setStop(p < START ? -1 : p >= FINALE ? STEPS.length : Math.max(0, STEPS.findLastIndex((s) => p >= s.at - 0.115)));
      setMet(ride > 0.98);
      if (p !== target || Math.abs(wanted - lean) > 0.3) wake();
    }
    function wake() {
      frame ||= requestAnimationFrame(tick);
    }
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      mouse = { x: e.clientX, y: e.clientY };
      wake();
    };
    wake();
    window.addEventListener("scroll", wake, { passive: true });
    window.addEventListener("resize", wake);
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", wake);
      window.removeEventListener("resize", wake);
      window.removeEventListener("pointermove", move);
    };
  }, []);

  const moving = stop >= 0;
  const finale = stop >= STEPS.length;
  const hint = cold && !moving ? "Still there? Your coffee's getting cold." : moving ? `Next stop: ${STEPS[stop]?.next}` : "Scroll to start the trains";
  const goOn = () => {
    const el = section.current!;
    const to = STEPS[stop + 1]?.at ?? 1;
    window.scrollTo({ top: el.offsetTop + to * (el.offsetHeight - window.innerHeight), behavior: "smooth" });
  };
  return (
    <section ref={section} className="meeting relative h-[560vh] motion-reduce:h-auto">
      <div className="sticky top-0 flex h-dvh min-h-[38rem] flex-col overflow-hidden motion-reduce:static motion-reduce:h-auto">
        <div className="relative z-10 mx-auto w-full max-w-7xl px-5 lg:px-10">
          <header className="flex items-center justify-between py-5">
            <Wordmark />
            <Link href="/auth" className="inline-flex min-h-11 items-center font-bold text-espresso underline-offset-4 hover:underline">Sign in</Link>
          </header>
          <div className="pt-2 lg:pt-6">
            <div inert={moving} className="headline">
              <div className="lg:flex lg:items-end lg:justify-between lg:gap-12">
                <h1 className="text-[clamp(2.75rem,6vw,6rem)] lg:whitespace-nowrap leading-[0.96] font-extrabold tracking-[-0.035em] text-espresso">
                  <span className="block">One good match.</span>
                  <span className="block">One good coffee.</span>
                </h1>
                <div className="max-w-md shrink-0 lg:max-w-sm lg:pb-2">
                  <p className="mt-4 text-lg text-mocha sm:text-xl lg:mt-0">AI matchmaking that sets up first dates at local coffee spots.</p>
                  <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                    <LinkButton href="/start">Get started</LinkButton>
                    <LinkButton href="/judge" variant="outline">I have a judge pass</LinkButton>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <ol className="tickets pointer-events-none absolute inset-x-0 mx-auto max-w-5xl px-5 motion-reduce:static motion-reduce:space-y-6 motion-reduce:py-10">
          {STEPS.map((s, i) => (
            <li key={s.title} data-ticket className="ticket absolute inset-0 flex items-center justify-center px-5 motion-reduce:static">
              <div className="ticket-paper flex w-full flex-col-reverse text-white sm:flex-row">
                <div className={`ticket-main flex flex-1 flex-col justify-center p-6 sm:p-8 lg:p-12 ${s.ticket}`}>
                  <p className="font-bold">Stop {i + 1} of {STEPS.length}</p>
                  <h2 className="mt-1 text-3xl leading-[1.02] font-extrabold tracking-tight text-balance sm:text-4xl lg:mt-3 lg:text-6xl">{s.title}</h2>
                  <p className="mt-2 text-lg lg:mt-5 lg:text-2xl">{s.text}</p>
                </div>
                <div className={`ticket-stub grid shrink-0 place-items-center ${s.stub}`}><Guard pose={s.pose} className={`h-[22dvh] max-h-72 sm:h-auto sm:max-h-none ${s.pose === "drinking" ? "sm:w-[68%]" : "sm:w-[90%]"}`} /></div>
              </div>
            </li>
          ))}
        </ol>
        <p className="finale pointer-events-none absolute inset-x-0 top-[15dvh] px-5 text-center text-[clamp(2.25rem,6vw,5.5rem)] leading-none font-extrabold tracking-[-0.03em] text-balance text-espresso motion-reduce:static">The rest is up to you two.</p>

        {/* The art sits under the buttons on short screens, so it ignores clicks. */}
        <div aria-hidden className={`station ${moving && !finale ? "is-busy" : ""} pointer-events-none relative mt-auto h-64 shrink-0 sm:h-72 tall:sm:h-80 lg:tall:h-[22rem] motion-reduce:mt-10`}>
          <div className="absolute inset-x-0 bottom-0 h-11 bg-mist sm:h-16" />
          <div className="absolute bottom-[4.6rem] left-1/2 h-4 w-44 -translate-x-1/2 rounded-md bg-espresso sm:bottom-[6.4rem] sm:h-5 sm:w-72" />
          <div className="absolute bottom-[3.2rem] left-1/2 flex h-6 w-32 -translate-x-1/2 justify-between sm:bottom-[4.8rem] sm:h-8 sm:w-56">
            <span className="w-2.5 bg-espresso" /><span className="w-2.5 bg-espresso" />
          </div>
          <Track className="absolute right-1/2 bottom-6 left-0 text-signal sm:bottom-9" />
          <Track className="absolute right-0 bottom-6 left-1/2 text-green sm:bottom-9" />
          {(["left", "right"] as const).map((side) => (
            <div key={side} data-train={side} className={`train absolute bottom-[2.15rem] sm:bottom-[3.15rem] ${side === "left" ? "train-left left-0" : "train-right right-0"}`}>
              <span className={`train-sign absolute bottom-full mb-5 rounded-md px-2.5 py-1 text-sm font-bold whitespace-nowrap text-white sm:mb-7 sm:text-lg ${side === "left" ? "sign-left bg-signal" : "sign-right bg-green"}`}>
                {side === "left" ? "You" : "Your match"}
              </span>
              <Train beam color={side === "left" ? "var(--color-signal)" : "var(--color-green)"} className={`block w-full ${side === "right" ? "-scale-x-100" : ""}`} />
            </div>
          ))}
          <div className={`platform-guard absolute bottom-[5.45rem] left-1/2 sm:bottom-[7.5rem] ${moving && !finale ? "is-off" : ""}`}>
            <Guard pose={met ? "match" : "hot"} cold={cold && !met} className={met ? "w-52 sm:w-72 lg:tall:w-96" : "w-28 sm:w-40 lg:tall:w-52"} />
          </div>
          <CupStop className="absolute bottom-2 left-1/2 size-14 -translate-x-1/2 sm:bottom-2 sm:size-24" />
          {met && (
            <svg viewBox="-100 -100 200 200" className="heart-puff absolute bottom-0 left-1/2 size-48 -translate-x-1/2 overflow-visible sm:size-80">
              {[-70, -42, -14, 14, 42, 70].map((a, i) => (
                <g key={a} transform={`rotate(${a})`}><g><Heart at="scale(1.5)" fill={i % 2 ? "var(--color-green)" : "var(--color-signal)"} /></g></g>
              ))}
            </svg>
          )}
        </div>

        {!finale && (
          <button type="button" onClick={goOn} className={`hint absolute left-1/2 inline-flex min-h-11 items-center gap-2.5 rounded-lg bg-espresso px-4 text-sm font-bold whitespace-nowrap text-white sm:text-base motion-reduce:hidden ${moving ? "hint-board" : "hint-bubble"}`}>
            <span key={hint} className="hint-text">{hint}</span>
            <svg viewBox="0 0 20 20" className="hint-arrow size-5" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 7l6 6 6-6" /></svg>
          </button>
        )}
      </div>
    </section>
  );
}
