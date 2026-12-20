"use client";

// The wait while a match run goes (docs/06-matching.md, "The wait"): a departures board counting
// down from 90 seconds, the Guard brewing, the person's own traits drifting in as warm labels,
// and the four steps ticking off as the server finishes each one.
import { useEffect, useRef, useState } from "react";
import { Guard } from "@/components/guard";
import { Alert, Button } from "@/components/ui";
import { api, message } from "@/lib/fetcher";
import type { RunView } from "./types";

const LIMIT_S = 90;
const STEPS = ["Reading your signals", "Checking your rhythm", "Asking the AI to choose", "Writing your match card"];
const TAGLINES = [
  "Warming the cups and reading your answers…",
  "Walking every carriage for your kind of person…",
  "Asking the barista for a second opinion…",
  "Polishing your ticket. Nearly there…",
];
// Where the floating labels sit around the Guard, in % of the stage.
const SPOTS = [[6, 12], [64, 6], [2, 58], [70, 48], [14, 86], [60, 84]];

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function Departing({ onDone }: { onDone: (run: RunView) => void }) {
  const [done, setDone] = useState(0); // steps finished
  const [traits, setTraits] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [left, setLeft] = useState(LIMIT_S);
  const [attempt, setAttempt] = useState(0);
  const started = useRef<number | null>(null);
  const finish = useRef(onDone);
  useEffect(() => { finish.current = onDone; });

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        // Starting again resumes a run still in progress, so a retry never matches anyone twice.
        let run = await api<RunView>("/api/match/start", { method: "POST" });
        if (!live) return;
        started.current ??= Date.now();
        setTraits(run.traits);
        setDone(1);
        await new Promise((r) => setTimeout(r, 700));
        setDone(2);
        if (run.step === "scored") run = await api<RunView>("/api/match/pick", { body: { run_id: run.run_id } });
        if (!live) return;
        if (run.step === "picked") {
          setDone(3);
          run = await api<RunView>("/api/match/reveal", { body: { run_id: run.run_id } });
        }
        if (!live) return;
        setDone(4);
        setTimeout(() => finish.current(run), 600);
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
  const tagline = late ? "Running a few minutes behind. We'll go with our best pick." : TAGLINES[Math.min(TAGLINES.length - 1, Math.floor((LIMIT_S - left) / 30))];

  return (
    <div className="pass pass-side pass-in mt-4 flex flex-1 flex-col lg:mt-6 lg:grid lg:flex-none lg:grid-cols-[minmax(0,6fr)_minmax(0,7fr)]">
      <div className="pass-stub bg-peach p-5 lg:p-10">
        <div className="relative mx-auto aspect-square w-full max-w-md" aria-hidden>
          <Guard pose="brewing" className="absolute inset-[14%] w-[72%]" />
          {traits.slice(0, SPOTS.length).map((t, i) => (
            <span key={t} className="trait-float absolute rounded-full bg-foam px-3 py-1.5 text-sm font-bold whitespace-nowrap text-espresso shadow-[0_0.4rem_0.8rem_-0.4rem_rgb(43_23_16/0.35)] lg:text-base" style={{ left: `${SPOTS[i][0]}%`, top: `${SPOTS[i][1]}%`, animationDelay: `${0.5 + i * 0.9}s, ${i * 0.7}s` }}>
              {t}
            </span>
          ))}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-6 p-5 lg:gap-8 lg:p-10">
        <div>
          <p className="text-sm font-bold tracking-widest text-mocha uppercase">Your match train</p>
          <h1 className="mt-1 text-3xl leading-tight font-extrabold tracking-tight text-espresso sm:text-4xl lg:text-5xl">Finding your match</h1>
        </div>
        <div className="departures" role="timer" aria-live="off" aria-label={late ? "Running late" : `Departing in ${clock(left)}`}>
          <span className="text-sm font-bold tracking-widest uppercase opacity-80">{late ? "Status" : "Departing in"}</span>
          <span className="departures-clock">{late ? "Delayed" : clock(left)}</span>
        </div>
        <p key={tagline} aria-live="polite" className="tagline-in text-lg text-mocha lg:text-xl">{tagline}</p>
        <ol className="space-y-3">
          {STEPS.map((s, i) => (
            <li key={s} className={`flex items-center gap-3 text-lg font-bold ${i < done ? "text-espresso" : i === done ? "text-espresso" : "text-steel"}`}>
              <span aria-hidden className={`grid size-8 shrink-0 place-items-center rounded-full border-2 ${i < done ? "step-tick border-green bg-green text-white" : i === done ? "border-signal step-now" : "border-mist"}`}>
                {i < done ? (
                  <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"><path d="M4 10.5l4 4 8-9" /></svg>
                ) : i === done ? <span className="size-2.5 rounded-full bg-signal" /> : null}
              </span>
              {s}
              <span className="sr-only">{i < done ? " (done)" : i === done ? " (in progress)" : ""}</span>
            </li>
          ))}
        </ol>
        {error && (
          <div className="space-y-3">
            <Alert>{error}</Alert>
            <Button variant="outline" onClick={() => { setError(null); setAttempt((a) => a + 1); }}>Try again</Button>
          </div>
        )}
      </div>
    </div>
  );
}
