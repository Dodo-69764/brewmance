"use client";

// The wait while a match run goes (docs/06-matching.md, "The wait"). After all that sign-up, this
// is an event: a departures board flipping down from 1:30, the Guard changing what he's doing at
// each step, the person's own traits arriving as luggage tags and packing themselves into a
// ticket, a train riding from station to station, a line that changes every ~22 seconds, and a
// celebration when the match lands. Everything holds still for people who turn off animations.
import { useEffect, useRef, useState } from "react";
import { CupStop, Guard, type Pose } from "@/components/guard";
import { Station, Track, Train } from "@/components/train";
import { Button, LinkButton } from "@/components/ui";
import { api, message } from "@/lib/fetcher";
import { STALE_VIBE } from "@/lib/matching/messages";
import type { RunView } from "./types";

const LIMIT_S = 90;
const LINE_MS = 22_000;
const STEPS = ["Reading your signals", "Checking your rhythm", "Asking the AI to choose", "Writing your match card"];
const STOPS = ["Signals", "Rhythm", "The pick", "Your card"];
// What the Guard is doing during each step.
const POSES: Pose[] = ["brewing", "brewing", "looking", "typing", "match"];
// Lines for each stage, a new one every ~22 seconds.
const LINES = [
  ["Reading your answers like tea leaves. Well, coffee grounds.", "Counting the bars on your social battery…", "Unpacking your briefcase, very carefully."],
  ["Playing 50 pretend weeks of your evenings. Yes, really.", "Checking whose Friday nights line up with yours…", "Matching your rhythm, beat by beat."],
  ["Walking every carriage for your kind of person…", "The AI is weighing five tickets. It's being picky, on your behalf.", "Asking the barista for a second opinion…"],
  ["Writing your match card in the coffee grounds…", "Warming the cups and polishing your ticket…", "Almost at the platform. Doors opening soon."],
];
const LATE = "Running a little behind. We'll go with our best pick for you.";
// Where the luggage tags hang around the Guard, in % of the stage.
const SPOTS = [[4, 10], [62, 4], [0, 56], [68, 46], [10, 84], [58, 82]];

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** The departures board's digits, each on its own little flap that flips when it changes. */
function Board({ text }: { text: string }) {
  return (
    <span className="departures-clock" aria-hidden>
      {text.split("").map((c, i) => <span key={`${i}-${c}`} className={c === ":" ? "px-0.5" : "flap"}>{c}</span>)}
    </span>
  );
}

/** A line that changes every ~22 seconds, so the wait never looks stuck. */
function useLine(stage: number, late: boolean) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), LINE_MS);
    return () => clearInterval(t);
  }, []);
  const lines = LINES[Math.min(stage, LINES.length - 1)];
  return late ? LATE : lines[tick % lines.length];
}

/** The route along the bottom: four stations, and the train rides to the step it's on. */
function Route({ done }: { done: number }) {
  const at = Math.min(done, STOPS.length - 1);
  return (
    <div aria-hidden className="relative mx-6 mt-14 h-20 sm:mx-12 lg:mt-12">
      <Track className="absolute top-8 -right-16 -left-16 text-steel/60" />
      <Track className="route-done absolute top-8 -left-16 text-signal" style={{ width: `calc(${(at / (STOPS.length - 1)) * 100}% + 4rem)` }} />
      {STOPS.map((stop, i) => (
        <div key={stop} className="absolute top-12" style={{ left: `${(i / (STOPS.length - 1)) * 100}%` }}>
          {i < STOPS.length - 1 ? <Station className="absolute bottom-[0.55rem] w-12 max-w-none -translate-x-1/2 sm:w-16" /> : <CupStop className="absolute size-12 max-w-none -translate-1/2" />}
          <span className={`station-board absolute top-6 -translate-x-1/2 ${i === at && done < STOPS.length ? "is-here" : ""}`}>{i < done ? "✓ " : ""}{stop}</span>
        </div>
      ))}
      <div className="route-train absolute bottom-[calc(100%-2.6rem)] w-24 -translate-x-1/2 sm:w-32" style={{ left: `${(at / (STOPS.length - 1)) * 100}%` }}>
        <Train color="var(--color-signal)" />
      </div>
    </div>
  );
}

/** The moment the match lands: two trains meet, hearts fly, and the doors open. */
function Celebration() {
  return (
    <div className="celebrate fixed inset-0 z-50 grid place-items-center overflow-hidden bg-milk/95 px-5" role="status">
      <div className="relative flex w-full max-w-3xl flex-col items-center text-center">
        <div className="relative h-28 w-full sm:h-36">
          <Track className="absolute bottom-0 -right-40 -left-40 text-steel/70" />
          <div className="celebrate-left absolute bottom-3 left-[calc(50%-11rem)] w-40 sm:left-[calc(50%-15rem)] sm:w-56"><Train color="var(--color-signal)" /></div>
          <div className="celebrate-right absolute right-[calc(50%-11rem)] bottom-3 w-40 -scale-x-100 sm:right-[calc(50%-15rem)] sm:w-56"><Train color="var(--color-green)" /></div>
          <svg viewBox="-60 -80 120 100" className="celebrate-hearts absolute bottom-16 left-1/2 w-40 -translate-x-1/2 overflow-visible" aria-hidden>
            {[[-40, -10, "var(--color-signal)"], [0, -30, "var(--color-brew)"], [38, -6, "var(--color-green)"], [-18, -50, "var(--color-signal)"], [22, -56, "var(--color-signal)"]].map(([x, y, c], i) => (
              <path key={i} style={{ animationDelay: `${0.9 + i * 0.12}s` }} d="M0 6C-9-1-13-7-9-12-5-16 0-13 0-9 0-13 5-16 9-12 13-7 9-1 0 6Z" transform={`translate(${x} ${y}) scale(1.6)`} fill={c as string} />
            ))}
          </svg>
        </div>
        <Guard pose="match" className="celebrate-guard mt-4 w-44 lg:w-56" />
        <h2 className="celebrate-title mt-4 text-5xl font-extrabold tracking-tight text-espresso lg:text-7xl">It&apos;s a match!</h2>
        <p className="celebrate-sub mt-2 text-xl text-mocha">Doors opening…</p>
      </div>
    </div>
  );
}

export function Departing({ onDone }: { onDone: (run: RunView) => void }) {
  const [done, setDone] = useState(0); // steps finished
  const [traits, setTraits] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [left, setLeft] = useState(LIMIT_S);
  const [attempt, setAttempt] = useState(0);
  const [party, setParty] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const started = useRef<number | null>(null);
  const finish = useRef(onDone);
  useEffect(() => { finish.current = onDone; });

  useEffect(() => {
    let live = true;
    const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
    (async () => {
      try {
        // Starting again resumes a run still in progress, so a retry never matches anyone twice.
        const start = () => api<RunView>("/api/match/start", { method: "POST" });
        let run = await start().catch(async (e: Error) => {
          if (e.message !== STALE_VIBE) throw e;
          // A profile from before signals existed: rebuild it from the saved answers, then go.
          setRefreshing(true);
          const vibe = await api<{ ready: boolean }>("/api/answers/complete", { method: "POST" });
          if (live) setRefreshing(false);
          if (!vibe.ready) throw new Error("Our AI kitchen is very busy right now, so your vibe profile couldn't refresh. Please try again in a minute.");
          started.current = Date.now(); // the 90 seconds start now, with the match run itself
          return start();
        });
        if (!live) return;
        started.current ??= Date.now();
        setTraits(run.traits);
        setDone(1);
        await pause(1400); // let the tags land before the train moves on
        if (!live) return;
        setDone(2);
        if (run.step === "scored") run = await api<RunView>("/api/match/pick", { body: { run_id: run.run_id } });
        if (!live) return;
        if (run.step === "picked") {
          setDone(3);
          run = await api<RunView>("/api/match/reveal", { body: { run_id: run.run_id } });
        }
        if (!live) return;
        setDone(4);
        const matched = run.step === "done" && !!run.match_id;
        if (matched) {
          setParty(true);
          await pause(window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 1200 : 3200);
        } else await pause(600);
        if (live) finish.current(run);
      } catch (e) {
        if (live) setError(message(e));
      }
    })();
    return () => { live = false; };
  }, [attempt]);

  useEffect(() => {
    started.current ??= Date.now();
    const t = setInterval(() => setLeft(Math.max(0, LIMIT_S - Math.round((Date.now() - started.current!) / 1000))), 500);
    return () => clearInterval(t);
  }, []);

  const late = left === 0;
  const rotating = useLine(Math.min(done, 3), late);
  const line = refreshing ? "Refreshing your vibe profile with our newest matching first. This one takes a minute or two." : rotating;

  // A failed run gets its own screen, with a way forward and a way back.
  if (error)
    return (
      <div className="pass pass-in mt-4 grid flex-1 place-items-center p-6 text-center lg:mt-6 lg:flex-none lg:p-16">
        <div className="flex max-w-xl flex-col items-center gap-3">
          <Guard pose="sorry" className="w-64 lg:w-80" />
          <h1 className="text-3xl font-extrabold tracking-tight text-espresso lg:text-5xl">The match train hit a signal</h1>
          <p className="text-lg text-mocha">Nothing is lost: your profile and answers are safe, and nobody was matched by mistake. Let&apos;s try that again.</p>
          <p className="text-sm text-mocha/80">{error}</p>
          <div className="mt-4 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Button onClick={() => { setError(null); setDone(0); setAttempt((a) => a + 1); }}>Try again</Button>
            <LinkButton href="/me" variant="outline">Back to my profile</LinkButton>
          </div>
        </div>
      </div>
    );

  return (
    <>
      <div className="pass pass-side pass-in mt-4 flex flex-col lg:mt-6 lg:grid lg:grid-cols-[minmax(0,6fr)_minmax(0,7fr)]">
        <div className="pass-stub bg-peach p-5 lg:p-6">
          <div className={`relative mx-auto aspect-square w-full max-w-sm lg:max-w-[20rem] ${done >= 2 ? "is-packed" : ""}`} aria-hidden>
            <div className="packer absolute inset-[16%]"><div key={POSES[done]} className="guard-hop"><Guard pose={POSES[done]} className="w-full" /></div></div>
            {traits.slice(0, SPOTS.length).map((t, i) => (
              <span key={t} className="luggage absolute" style={{ left: `${SPOTS[i][0]}%`, top: `${SPOTS[i][1]}%`, animationDelay: `${0.2 + i * 0.35}s, ${i * 0.7}s`, "--col": i % 2, "--row": Math.floor(i / 2) } as React.CSSProperties}>
                {t}
              </span>
            ))}
            {done >= 2 && <span className="ticket-pop absolute top-[51%] left-1/2 -translate-x-1/2 rotate-[-4deg] rounded-md border-2 border-dashed border-espresso bg-foam px-3 py-1 text-xs font-extrabold tracking-widest whitespace-nowrap text-espresso uppercase">Packed for the trip</span>}
          </div>
        </div>
        <div className="flex flex-col gap-5 p-5 lg:gap-4 lg:p-7">
          <div>
            <p className="text-sm font-bold tracking-widest text-mocha uppercase">Your match train</p>
            <h1 className="mt-1 text-3xl leading-tight font-extrabold tracking-tight text-espresso sm:text-4xl lg:text-5xl">Finding your match</h1>
          </div>
          <div className="departures" role="timer" aria-live="off" aria-label={late ? "Running late" : `Departing in ${clock(left)}`}>
            <span className="text-sm font-bold tracking-widest uppercase opacity-80">{late ? "Status" : "Departing in"}</span>
            {late ? <span className="departures-clock">Delayed</span> : <Board text={clock(left)} />}
          </div>
          <p key={line} aria-live="polite" className="tagline-in min-h-[3.5rem] text-lg text-mocha lg:text-xl">{line}</p>
          <ol className="space-y-2.5">
            {STEPS.map((s, i) => (
              <li key={s} className={`flex items-center gap-3 text-lg font-bold ${i <= done ? "text-espresso" : "text-steel"}`}>
                <span aria-hidden className={`grid size-8 shrink-0 place-items-center rounded-full border-2 ${i < done ? "step-tick border-green bg-green text-white" : i === done ? "step-now border-signal" : "border-mist"}`}>
                  {i < done ? (
                    <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"><path d="M4 10.5l4 4 8-9" /></svg>
                  ) : i === done ? <span className="size-2.5 rounded-full bg-signal" /> : null}
                </span>
                {s}
                <span className="sr-only">{i < done ? " (done)" : i === done ? " (in progress)" : ""}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <Route done={done} />
      {party && <Celebration />}
    </>
  );
}
