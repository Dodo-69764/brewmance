"use client";

// Two social rhythms drawn as waves across one simulated week (docs/06-matching.md, "Rhythm").
// High means "wants to go out", low means "needs a night in". Where both are up, or one is up
// and the other is happy either way, the slot lights up: those are the easy coffee times.
import type { Mood, Outcome } from "@/lib/matching/rhythm";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const LEVEL: Record<Mood, number> = { out: 0.86, easy: 0.5, in: 0.14 };
const W = 700;
const H = 180;
const PAD = 14;

const x = (i: number, n: number) => PAD + (i * (W - 2 * PAD)) / (n - 1);
const y = (v: number) => H - 22 - v * (H - 44);

/** A smooth line through the points (Catmull-Rom as cubic Béziers). */
function path(values: number[]) {
  const p = values.map((v, i) => [x(i, values.length), y(v)]);
  let d = `M${p[0][0]},${p[0][1]}`;
  for (let i = 0; i < p.length - 1; i++) {
    const [a, b, c, e] = [p[i - 1] ?? p[i], p[i], p[i + 1], p[i + 2] ?? p[i + 1]];
    d += ` C${b[0] + (c[0] - a[0]) / 6},${b[1] + (c[1] - a[1]) / 6} ${c[0] - (e[0] - b[0]) / 6},${c[1] - (e[1] - b[1]) / 6} ${c[0]},${c[1]}`;
  }
  return d;
}

/** Softens the week into a wave: each slot blends a little with its neighbours. */
function soften(v: number[]) {
  let out = v;
  for (let pass = 0; pass < 1; pass++) out = out.map((x, i) => (out[Math.max(0, i - 1)] + 2 * x + out[Math.min(out.length - 1, i + 1)]) / 4);
  return out;
}

export function Waves({ weeks, outcomes, names, play }: { weeks: [Mood[], Mood[]]; outcomes: Outcome[]; names: [string, string]; /** A playhead walks through the week. */ play?: boolean }) {
  const [mine, theirs] = weeks.map((w) => soften(w.map((m) => LEVEL[m])));
  const lit = outcomes.map((o) => o === "both_out" || o === "cover");
  const n = mine.length;
  return (
    <figure className="waves">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Your week and ${names[1]}'s week. ${lit.filter(Boolean).length} of ${n} times of day suit you both.`}>
        {DAYS.map((d, i) => (
          <g key={d}>
            {i % 2 === 0 && <rect x={x(i * 4 - 0.5, n)} y={4} width={x(4, n) - x(0, n)} height={H - 26} rx={8} fill="var(--color-milk)" />}
            <text x={x(i * 4 + 1.5, n)} y={H - 4} textAnchor="middle" className="fill-mocha text-[13px] font-bold">{d}</text>
          </g>
        ))}
        {lit.map((on, i) => on && <rect key={i} className="wave-glow" style={{ animationDelay: `${1.2 + i * 0.05}s` }} x={x(i, n) - 9} y={10} width={18} height={H - 40} rx={9} fill="var(--color-peach)" />)}
        <path d={`${path(theirs)} L${x(n - 1, n)},${H - 22} L${x(0, n)},${H - 22}Z`} fill="var(--color-green)" fillOpacity={0.08} />
        <path d={`${path(mine)} L${x(n - 1, n)},${H - 22} L${x(0, n)},${H - 22}Z`} fill="var(--color-signal)" fillOpacity={0.08} />
        <path d={path(theirs)} className="wave wave-theirs" fill="none" stroke="var(--color-green)" strokeWidth={5} strokeLinecap="round" pathLength={1} />
        <path d={path(mine)} className="wave wave-mine" fill="none" stroke="var(--color-signal)" strokeWidth={5} strokeLinecap="round" pathLength={1} />
        {play && <line className="wave-playhead" x1={PAD} x2={PAD} y1={6} y2={H - 24} stroke="var(--color-espresso)" strokeWidth={2} strokeDasharray="4 4" />}
        {lit.map((on, i) => on && (
          <circle key={i} className="wave-spark" style={{ animationDelay: `${1.4 + i * 0.05}s` }} cx={x(i, n)} cy={y(Math.max(mine[i], theirs[i])) - 12} r={5} fill="var(--color-brew)" stroke="var(--color-espresso)" strokeWidth={2} />
        ))}
      </svg>
      <figcaption className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm font-bold text-mocha">
        <span className="inline-flex items-center gap-2"><span className="h-1.5 w-6 rounded-full bg-signal" />You</span>
        <span className="inline-flex items-center gap-2"><span className="h-1.5 w-6 rounded-full bg-green" />{names[1]}</span>
        <span className="inline-flex items-center gap-2"><span className="size-3 rounded-full border-2 border-espresso bg-brew" />Good times for a coffee</span>
        <span className="font-normal">Up: wants to go out. Down: needs a night in.</span>
      </figcaption>
    </figure>
  );
}
