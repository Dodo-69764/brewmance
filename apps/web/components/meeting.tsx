"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CupStop, Guard, Heart, useIdle } from "./guard";
import { Track, Train } from "./train";
import { LinkButton, Wordmark } from "./ui";

const STEPS = [
  { title: "Answer a few odd questions", text: "What you'd pack in a mystery briefcase says more than a bio." },
  { title: "Get one match at a time", text: "No swiping. If nobody fits yet, we keep looking." },
  { title: "Meet for coffee", text: "Pick a slot at a partner café and get a discount voucher." },
];
const START = 0.1; // when the headline gives way to the steps
const ARRIVALS = [0, 0.4, 0.8];
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/**
 * The landing page's opening: your train and your match's train close in on one café as the page scrolls.
 * On a computer they also lean towards the mouse, and their headlights follow it.
 */
export function Meeting() {
  const section = useRef<HTMLElement>(null);
  const [stop, setStop] = useState(-1); // which step the trains have reached
  const [met, setMet] = useState(false);
  const cold = useIdle();

  useEffect(() => {
    const el = section.current!;
    const set = (name: string, value: string | number) => el.style.setProperty(name, String(value));
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      set("--p", 1);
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
      set("--p", p.toFixed(4));
      set("--lean", `${(lean * (1 - p)).toFixed(1)}px`);
      el.querySelectorAll<HTMLElement>("[data-train]").forEach((train) => {
        const r = train.getBoundingClientRect();
        const left = train.dataset.train === "left";
        const x = left ? r.right : r.left;
        const ahead = mouse ? Math.max(40, left ? mouse.x - x : x - mouse.x) : 1;
        const angle = mouse ? (Math.atan2(mouse.y - (r.top + r.height / 2), ahead) * 180) / Math.PI : 0;
        train.style.setProperty("--beam", `${clamp(angle, -24, 12).toFixed(1)}deg`);
      });
      setStop(p < START ? -1 : ARRIVALS.findLastIndex((a) => p >= a));
      setMet(p > 0.97);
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
  return (
    <section ref={section} className="meeting relative h-[320vh] motion-reduce:h-auto">
      <div className="sticky top-0 flex h-dvh min-h-[38rem] flex-col overflow-hidden motion-reduce:static motion-reduce:h-auto">
        <div className="mx-auto w-full max-w-7xl px-5 lg:px-10">
          <header className="flex items-center justify-between py-5">
            <Wordmark />
            <Link href="/auth" className="inline-flex min-h-11 items-center font-bold text-espresso underline-offset-4 hover:underline">Sign in</Link>
          </header>
          <div className="grid pt-2 lg:pt-6">
            <div inert={moving} className={`stage-layer ${moving ? "opacity-0" : ""}`}>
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
            <ol className={`stage-layer pointer-events-none grid content-start gap-5 lg:grid-cols-3 lg:gap-12 motion-reduce:mt-10 motion-reduce:opacity-100 ${moving ? "" : "opacity-0"}`}>
              {STEPS.map((s, i) => (
                <li key={s.title} className={`border-t-[6px] pt-3 transition-[opacity,border-color] duration-500 motion-reduce:opacity-100 lg:pt-5 ${stop >= i ? "border-signal" : "border-mist opacity-45"}`}>
                  <h2 className="text-2xl leading-tight font-extrabold tracking-tight text-balance text-espresso lg:text-4xl">{s.title}</h2>
                  <p className="mt-1 text-mocha lg:mt-3 lg:text-xl">{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>

        {/* The art sits under the buttons on short screens, so it ignores clicks. */}
        <div aria-hidden className="station pointer-events-none relative mt-auto h-64 shrink-0 sm:h-72 tall:sm:h-80 lg:tall:h-[22rem] motion-reduce:mt-10">
          <div className="absolute inset-x-0 bottom-0 h-11 bg-mist sm:h-16" />
          <div className="absolute bottom-[4.6rem] left-1/2 h-4 w-44 -translate-x-1/2 rounded-md bg-espresso sm:bottom-[6.4rem] sm:h-5 sm:w-72" />
          <div className="absolute bottom-[3.2rem] left-1/2 flex h-6 w-32 -translate-x-1/2 justify-between sm:bottom-[4.8rem] sm:h-8 sm:w-56">
            <span className="w-2.5 bg-espresso" /><span className="w-2.5 bg-espresso" />
          </div>
          <Track className="absolute right-1/2 bottom-6 left-0 text-signal sm:bottom-9" />
          <Track className="absolute right-0 bottom-6 left-1/2 text-green sm:bottom-9" />
          {(["left", "right"] as const).map((side) => (
            <div key={side} data-train={side} className={`train absolute bottom-[2.15rem] sm:bottom-[3.15rem] ${side === "left" ? "train-left left-0" : "train-right right-0"}`}>
              <span className={`absolute bottom-full mb-5 rounded-md px-2.5 py-1 text-sm font-bold whitespace-nowrap text-white sm:mb-7 sm:text-lg ${side === "left" ? "sign-left bg-signal" : "sign-right bg-green"}`}>
                {side === "left" ? "You" : "Your match"}
              </span>
              <Train beam color={side === "left" ? "var(--color-signal)" : "var(--color-green)"} className={`block w-full ${side === "right" ? "-scale-x-100" : ""}`} />
            </div>
          ))}
          <div className="absolute bottom-[5.45rem] left-1/2 -translate-x-1/2 sm:bottom-[7.5rem]">
            <Guard pose={met ? "match" : "hot"} cold={cold && !met} className={met ? "w-52 sm:w-72 lg:tall:w-96" : "w-28 sm:w-40 lg:tall:w-52"} />
            <p className={`absolute bottom-full left-1/2 mb-1 w-max -translate-x-1/2 rounded-lg bg-espresso px-3 py-1.5 text-sm font-bold text-white transition-opacity duration-700 ${cold && !met ? "" : "opacity-0"}`}>
              Still there? Your coffee&apos;s getting cold.
            </p>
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
      </div>
    </section>
  );
}
