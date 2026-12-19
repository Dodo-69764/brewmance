"use client";

import { useEffect, useRef, useState } from "react";
import { type Flag, flagsOf, guessType, type Note, type Option, phoneOf, type Question, SCALES } from "@/lib/answers";
import type { Json } from "@/lib/supabase/types";

type Props = { q: Question; value?: Json; onChange: (v: Json) => void };
type Way = "left" | "right";
const FAR = 90;
const QUICK_MS = 4000;

/** A card people can drag sideways. Every swipe also has a button, so nobody has to drag. */
function Swipe({ onSwipe, leaving, className, children }: { onSwipe: (way: Way) => void; leaving: Way | null; className?: string; children: (x: number) => React.ReactNode }) {
  const [x, setX] = useState(0);
  const from = useRef<number | null>(null);
  const end = () => {
    if (from.current === null) return;
    from.current = null;
    if (Math.abs(x) > FAR) onSwipe(x < 0 ? "left" : "right");
    else setX(0);
  };
  const shown = leaving ? (leaving === "left" ? -520 : 520) : x;
  return (
    <div
      className={`cursor-grab touch-pan-y select-none active:cursor-grabbing ${className ?? ""}`}
      onPointerDown={(e) => {
        if (leaving || (e.target as Element).closest("button")) return;
        from.current = e.clientX;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => { if (from.current !== null) setX(e.clientX - from.current); }}
      onPointerUp={end}
      onPointerCancel={() => { from.current = null; setX(0); }}
      style={{ transform: `translateX(${shown}px) rotate(${shown / 28}deg)`, opacity: leaving ? 0 : 1, transition: x && !leaving ? "none" : "transform 0.25s ease-out, opacity 0.25s" }}
    >
      {children(shown)}
    </div>
  );
}

/** Lets the old card fly off before the next one shows. */
function useLeave() {
  const [leaving, setLeaving] = useState<Way | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const leave = (way: Way, then: () => void) => {
    if (leaving) return;
    setLeaving(way);
    timer.current = setTimeout(() => { setLeaving(null); then(); }, 230);
  };
  return { leaving, leave };
}

const FLAG = { red: ["Red flag", "var(--color-signal)"], green: ["Green flag", "var(--color-green)"] } as const;
const FlagIcon = ({ flag, className }: { flag: Flag; className?: string }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden>
    <path d="M8 4v25" stroke="var(--color-espresso)" strokeWidth={3} strokeLinecap="round" />
    <path d="M9 5q6-3 11 0t9 0l-3 6 3 7q-4 3-9 0t-11 0Z" fill={FLAG[flag][1]} />
  </svg>
);

/** Slide left for a red flag, right for a green one. Afterwards any card can be flipped. */
export function Flags({ q, value, onChange }: Props) {
  const cards = q.options as Option[];
  const flags = flagsOf(q, value);
  const { leaving, leave } = useLeave();
  const left = cards.filter((c) => !flags[c.id]);
  const [card, below] = left;
  if (!card)
    return (
      <div>
        <p role="status" className="text-lg font-bold text-espresso">All sorted. Tap one to change it.</p>
        <ul className="mt-4 divide-y divide-mist">
          {cards.map((c) => {
            const flag = flags[c.id];
            return (
              <li key={c.id}>
                <button type="button" onClick={() => onChange({ ...flags, [c.id]: flag === "red" ? "green" : "red" })} className="flex min-h-12 w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-mist/40">
                  <FlagIcon flag={flag} className="size-7 shrink-0" />
                  <span className="flex-1">{c.label}</span>
                  <span className={`shrink-0 font-bold ${flag === "red" ? "text-signal" : "text-green"}`}>{FLAG[flag][0]}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    );
  const choose = (flag: Flag) => leave(flag === "red" ? "left" : "right", () => onChange({ ...flags, [card.id]: flag }));
  return (
    <div className="space-y-6" onKeyDown={(e) => { if (e.key === "ArrowLeft") choose("red"); if (e.key === "ArrowRight") choose("green"); }}>
      <div className="relative mx-auto h-64 w-full max-w-md lg:h-72">
        <div aria-hidden className="absolute inset-x-6 top-4 bottom-0 grid place-items-center rounded-2xl border-2 border-mist bg-milk p-6 text-center text-xl font-bold text-mocha/40">{leaving && below?.label}</div>
        <Swipe key={card.id} leaving={leaving} onSwipe={(way) => choose(way === "left" ? "red" : "green")} className="absolute inset-x-2 top-0 bottom-4">
          {(x) => (
            <div className="card-in grid h-full place-items-center rounded-2xl border-[3px] border-espresso bg-peach p-6">
              <p aria-live="polite" className="text-center text-2xl leading-snug font-extrabold text-balance text-espresso lg:text-3xl">{card.label}</p>
              {(["red", "green"] as const).map((f) => (
                <span key={f} aria-hidden className={`absolute top-4 rounded-md border-[3px] bg-foam px-2 py-0.5 text-lg font-extrabold ${f === "red" ? "right-4 rotate-6 border-signal text-signal" : "left-4 -rotate-6 border-green text-green"}`}
                  style={{ opacity: Math.min(1, Math.max(0, (f === "red" ? -x : x) / FAR)) }}>{FLAG[f][0]}</span>
              ))}
            </div>
          )}
        </Swipe>
      </div>
      <div className="mx-auto grid max-w-md grid-cols-2 gap-3">
        {(["red", "green"] as const).map((f) => (
          <button key={f} type="button" onClick={() => choose(f)} className={`inline-flex min-h-14 items-center justify-center gap-2 rounded-xl border-2 bg-foam font-bold ${f === "red" ? "border-signal text-signal hover:bg-signal-soft" : "border-green text-green hover:bg-mint"}`}>
            <FlagIcon flag={f} className="size-6" />{FLAG[f][0]}
          </button>
        ))}
      </div>
      <p role="status" className="text-center text-mocha">Card {cards.length - left.length + 1} of {cards.length}. Slide it left or right, or use the buttons.</p>
    </div>
  );
}

const HUES = ["var(--color-signal)", "var(--color-green)", "var(--color-brew-dark)", "#1d4f91"];

/** Notifications land one at a time. What people do with each one, and how quickly, suggests a personality type. */
export function Phone({ q, value, onChange }: Props) {
  const notes = q.options as Note[];
  const { actions, type } = phoneOf(q, value);
  const { leaving, leave } = useLeave();
  const quick = useRef(true);
  const n = notes.findIndex((note) => !actions[note.id]);
  const note = notes[n];
  useEffect(() => {
    quick.current = true;
    const timer = setTimeout(() => { quick.current = false; }, QUICK_MS);
    return () => clearTimeout(timer);
  }, [n]);

  const act = (did: string, way: Way) => {
    const fast = quick.current;
    leave(way, () => {
      const next = { ...actions, [note.id]: { did, quick: fast } };
      onChange({ actions: next, type: n === notes.length - 1 ? guessType(q, next) : null });
    });
  };
  const button = "min-h-11 rounded-lg text-sm font-bold transition-colors";
  return (
    <div className="grid items-center gap-8 md:grid-cols-[18rem_minmax(0,1fr)] lg:gap-10">
      <div className="mx-auto w-72 rounded-[2.5rem] border-[9px] border-espresso bg-espresso">
        <div className="phone-screen flex h-[29rem] flex-col overflow-hidden rounded-[1.9rem] px-3 pb-3 text-white">
          <div aria-hidden className="mx-auto mt-2 h-5 w-20 rounded-full bg-espresso" />
          <p aria-hidden className="mt-5 text-center text-6xl leading-none font-extrabold tabular-nums">9:0{Math.min(9, n < 0 ? notes.length : n)}</p>
          <p aria-hidden className="mt-1 text-center text-sm">Saturday night</p>
          <div className="my-auto">
            {note ? (
              <Swipe key={note.id} leaving={leaving} onSwipe={(way) => act(way === "left" ? "dismiss" : "snooze", way)}>
                {() => (
                  <div className="note-in rounded-2xl bg-foam p-3 text-ink">
                    <div aria-live="polite">
                      <p className="flex items-center gap-2 text-sm font-bold">
                        <span aria-hidden className="grid size-6 place-items-center rounded-md text-xs text-white" style={{ background: HUES[n % HUES.length] }}>{note.from.replace("Your ", "")[0].toUpperCase()}</span>{note.from}
                      </p>
                      <p className="mt-1.5 leading-snug">{note.text}</p>
                    </div>
                    {note.replies && (
                      <div className="mt-3 grid gap-1.5">
                        {note.replies.map((r) => <button key={r.id} type="button" onClick={() => act(r.id, "right")} className={`${button} bg-mint px-3 text-green hover:bg-mist`}>{r.label}</button>)}
                      </div>
                    )}
                    <div className="mt-2 grid grid-cols-3 gap-1.5">
                      {([["dismiss", "Swipe away", "left"], ["snooze", "Snooze", "right"], ["open", "Open", "right"]] as const).map(([id, label, way]) => (
                        <button key={id} type="button" onClick={() => act(id, way)} className={`${button} bg-mist/60 px-1 leading-tight hover:bg-mist`}>{label}</button>
                      ))}
                    </div>
                  </div>
                )}
              </Swipe>
            ) : (
              <p className="text-center text-xl font-bold text-balance">All quiet. Time for a coffee.</p>
            )}
          </div>
          <div aria-hidden className="mx-auto h-1 w-24 rounded-full bg-white/70" />
        </div>
      </div>
      {type ? (
        <div>
          <p className="text-mocha">Your type looks like</p>
          <p role="status" className="text-6xl font-extrabold tracking-tight text-espresso">{type}</p>
          <p className="mt-3 text-mocha">Not quite you? Change any side.</p>
          <div className="mt-4 space-y-2">
            {SCALES.map(([a, aWord, b, bWord], i) => (
              <div key={a} role="group" aria-label={`${aWord} or ${bWord}`} className="grid grid-cols-2 gap-1 rounded-lg bg-mist/60 p-1">
                {([[a, aWord], [b, bWord]] as const).map(([letter, word]) => (
                  <button key={letter} type="button" aria-pressed={type[i] === letter} onClick={() => onChange({ actions, type: type.slice(0, i) + letter + type.slice(i + 1) })}
                    className={`min-h-11 rounded-md px-2 text-sm font-bold sm:text-base ${type[i] === letter ? "bg-green text-white" : "text-mocha hover:bg-mist"}`}>{word}</button>
                ))}
              </div>
            ))}
          </div>
          <button type="button" onClick={() => onChange({ actions: {}, type: null })} className="mt-3 min-h-11 font-bold text-signal underline-offset-4 hover:underline">Play again</button>
        </div>
      ) : (
        <div className="space-y-3 text-lg">
          <p className="font-bold text-espresso" role="status">Notification {n + 1} of {notes.length}</p>
          <p className="text-mocha">Do what you&apos;d really do: reply, open it, snooze it or swipe it away.</p>
          <p className="text-mocha">Quick answers count for a little more, so go with your gut.</p>
        </div>
      )}
    </div>
  );
}
