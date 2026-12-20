"use client";

import { useEffect, useRef, useState } from "react";
import { batteryOf, DRAIN, hoursWords, RECHARGE } from "@/lib/answers";
import type { Battery } from "@/lib/social";
import { Heart } from "./guard";
import type { Json } from "@/lib/supabase/types";

export const SIZES: [number, string][] = [
  [0, "Empty: I'd like to go home now"], [20, "Tiny: one good conversation is plenty"], [45, "Small: a quiet evening with a few people"],
  [70, "Medium: a party, then a day off"], [90, "Big: bring everyone"], [100, "Endless: the party is wherever I am"],
];
/** How much of the charge is fading away, and how many seconds a drop of it takes to run out. */
const FADE = [0.12, 0.3, 0.5, 0.75, 1];
const SECONDS = [9, 6, 4, 2.4, 1.2];
const WAVE = "M0 14Q25 0 50 14T100 14T150 14T200 14V0H0Z";
/** Holding it fills an empty battery in about this long. */
const FILL_MS = 3200;

/** Press and hold the battery to fill it. Solid colour is the charge, and the faded part on top is how fast it goes. */
export function BatteryInput({ value, onChange }: { value?: Json; onChange: (v: Json) => void }) {
  const { capacity, drain, recharge_hours } = batteryOf(value);
  const [live, setLive] = useState<number | null>(null); // the level while it's being held
  const frame = useRef(0);
  const filling = useRef<number | null>(null);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const now = live ?? capacity ?? 0;
  const shown = Math.round(now);
  const size = SIZES.find(([n]) => shown <= n)![1];
  const untouched = capacity === null && live === null;
  const level = untouched ? -8 : Math.max(now, 3);
  const colour = shown < 35 ? "var(--color-signal)" : shown < 65 ? "var(--color-brew)" : "var(--color-green)";
  const set = (n: number) => onChange({ capacity: Math.min(100, Math.max(0, Math.round(n))), drain, recharge_hours });

  const hold = () => {
    if (filling.current !== null) return;
    const from = capacity ?? 0;
    let start: number | null = null;
    filling.current = from;
    const step = (t: number) => {
      start ??= t;
      filling.current = Math.min(100, from + ((t - start) / FILL_MS) * 100);
      setLive(filling.current);
      if (filling.current < 100) frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  };
  const release = () => {
    if (filling.current === null) return;
    cancelAnimationFrame(frame.current);
    set(filling.current);
    filling.current = null;
    setLive(null);
  };
  const keys = (e: React.KeyboardEvent) => {
    const step = { ArrowUp: 5, ArrowRight: 5, ArrowDown: -5, ArrowLeft: -5 }[e.key];
    if (step) set((capacity ?? 0) + step);
    else if (e.key === "Home" || e.key === "End") set(e.key === "End" ? 100 : 0);
    else if (e.key === " ") hold();
    else return;
    e.preventDefault();
  };

  return (
    <div className="grid items-center gap-8 sm:grid-cols-[auto_minmax(0,1fr)] lg:gap-12">
      <div className="mx-auto text-center">
        <div aria-hidden className="mx-auto h-5 w-20 rounded-t-lg bg-espresso" />
        <div role="slider" tabIndex={0} aria-label="How big is your social battery?" aria-valuemin={0} aria-valuemax={100} aria-valuenow={shown} aria-valuetext={`${shown}%. ${size}`} aria-orientation="vertical"
          onPointerDown={(e) => { if (e.button === 0) { e.currentTarget.setPointerCapture(e.pointerId); hold(); } }}
          onPointerUp={release} onPointerCancel={release} onContextMenu={(e) => e.preventDefault()}
          onKeyDown={keys} onKeyUp={(e) => { if (e.key === " ") release(); }} onBlur={release}
          className={`battery-shell ${live !== null ? "is-filling" : ""}`}>
          <div className="battery" style={{ "--charge": colour, "--speed": `${drain ? SECONDS[drain - 1] : 6}s` } as React.CSSProperties}>
            <div className="battery-liquid" style={{ transform: `translateY(${100 - level}%)` }}>
              <div className="battery-fade" style={{ transform: `scaleY(${drain && live === null ? (level / 100) * FADE[drain - 1] : 0})` }} />
              {drain && shown > 0 && [12, 34, 56, 78].map((x, i) => <i key={`${x}-${drain}`} className="battery-drop" style={{ left: `${x}%`, animationDelay: `calc(var(--speed) * -${(i * 0.37) % 1})` }} />)}
              <svg aria-hidden viewBox="0 0 200 15" preserveAspectRatio="none" className="battery-wave"><path d={WAVE} fill="var(--color-foam)" /></svg>
            </div>
            {untouched ? <span className="battery-press">Press<br />and hold</span> : <span className="battery-number">{shown}%</span>}
          </div>
        </div>
        <button type="button" onClick={() => set(0)} disabled={!capacity} className="mt-1 min-h-11 px-3 font-bold text-signal underline-offset-4 hover:underline disabled:invisible">Empty it</button>
      </div>
      <div className="space-y-7">
        <div>
          <p className="text-xl font-bold text-espresso">How big is it?</p>
          <p className="mt-1 text-mocha">Press and hold the battery to charge it. Let go when it feels like you.</p>
          <p role="status" className="mt-2 min-h-14 text-lg font-bold text-espresso sm:min-h-7">{untouched ? "" : size}</p>
        </div>
        <div role="group" aria-labelledby="drain">
          <p id="drain" className="text-xl font-bold text-espresso">How fast does it drain around people?</p>
          <p className="mt-1 text-mocha">The more it fades, the faster it goes.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {DRAIN.map((d, i) => (
              <button key={d} type="button" aria-pressed={drain === i + 1} onClick={() => onChange({ capacity, drain: i + 1, recharge_hours })}
                className={`min-h-11 rounded-lg border px-4 text-base font-semibold transition-colors ${drain === i + 1 ? "border-green bg-green text-white" : "border-steel bg-foam text-ink hover:bg-mist/50"}`}>{d}</button>
            ))}
          </div>
        </div>
        <div role="group" aria-labelledby="recharge">
          <div className="flex items-center gap-4">
            <Charger on={recharge_hours !== null} />
            <div>
              <p id="recharge" className="text-xl font-bold text-espresso">How do you recharge?</p>
              <p className="mt-1 text-mocha">After a lot of people, what gets you back to full?</p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {RECHARGE.map(([hours, label]) => (
              <button key={hours} type="button" aria-pressed={recharge_hours === hours} onClick={() => onChange({ capacity, drain, recharge_hours: hours })}
                className={`min-h-11 rounded-lg border px-4 text-base font-semibold transition-colors ${recharge_hours === hours ? "border-green bg-green text-white" : "border-steel bg-foam text-ink hover:bg-mist/50"}`}>{label}</button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

const INK = "var(--color-espresso)";

/** A plug and its socket, drawn like the battery. It plugs in once they've chosen. */
function Charger({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 100 64" className={`charger w-20 shrink-0 overflow-visible ${on ? "is-on" : ""}`} aria-hidden stroke={INK} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round">
      <rect x={78} y={6} width={18} height={52} rx={6} fill="var(--color-mint)" />
      <path d="M85 24v4M85 36v4" strokeWidth={3} />
      <g className="charger-plug">
        <path d="M4 58C4 40 22 50 26 36S30 30 34 32" fill="none" />
        <path d="M62 24h12M62 40h12" strokeWidth={5} />
        <rect x={32} y={16} width={32} height={32} rx={8} fill="var(--color-foam)" />
        <Heart at="translate(48 33) scale(.75)" />
      </g>
      <path className="charger-spark" d="M86 -6l-5 8h7l-5 8" fill="none" stroke="var(--color-brew)" />
    </svg>
  );
}

const Reading = ({ label, value, children }: { label: string; value: string; children: React.ReactNode }) => (
  <div className="flex items-center gap-4">
    <svg viewBox="0 0 120 40" className="w-24 shrink-0 overflow-visible sm:w-28" aria-hidden stroke={INK} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">{children}</svg>
    <div>
      <dt className="text-sm font-bold text-mocha">{label}</dt>
      <dd className="text-lg leading-snug font-extrabold text-espresso">{value}</dd>
    </div>
  </div>
);
const DROP = "M0-11C5-4 8 0 8 4A8 8 0 0 1-8 4C-8 0-5-4 0-11Z";

/** The whole social battery on the profile, so a middle score still says something real. */
export function BatteryReadings({ capacity, drain, recharge_hours }: Battery) {
  const size = SIZES.find(([n]) => capacity <= n)![1].split(":")[0];
  const refill = RECHARGE.findIndex(([h]) => h === recharge_hours);
  const colour = capacity < 35 ? "var(--color-signal)" : capacity < 65 ? "var(--color-brew)" : "var(--color-green)";
  return (
    <dl className="grid gap-5">
      <Reading label="How big it is" value={`${size}, ${capacity}%`}>
        <rect x={3} y={5} width={104} height={30} rx={8} fill="var(--color-foam)" />
        <rect x={107} y={13} width={8} height={14} rx={3} fill={INK} />
        {capacity > 0 && <rect x={9} y={11} width={Math.max(6, (92 * capacity) / 100)} height={18} rx={4} fill={colour} stroke="none" />}
      </Reading>
      <Reading label="Drains around people" value={DRAIN[drain - 1]}>
        {DRAIN.map((d, i) => <path key={d} d={DROP} transform={`translate(${12 + i * 24} 22)`} fill={i < drain ? "var(--color-brew)" : "var(--color-foam)"} />)}
      </Reading>
      {refill >= 0 && (
        <Reading label="Recharges with" value={`${RECHARGE[refill][1]}, ${hoursWords(recharge_hours)}`}>
          {RECHARGE.map(([h], i) => <rect key={h} x={4 + i * 29} y={12} width={24} height={16} rx={5} fill={i <= refill ? "var(--color-green)" : "var(--color-foam)"} />)}
        </Reading>
      )}
    </dl>
  );
}
