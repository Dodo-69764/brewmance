"use client";

// The judges' brain view (docs/06-matching.md, "Brain view"): the saved breakdown of one match,
// played step by step. The judge is on the left, their match on the right, the brain in the
// middle. It only reads the breakdown: no AI, nothing recomputed. Reduced motion shows still frames.
import { useEffect, useState } from "react";
import type { Breakdown, PersonBreakdown } from "@/lib/matching/breakdown";
import type { Reveal } from "@/lib/matching/reveal";
import { Waves } from "./waves";

const STEPS = [
  ["Cards drop their tags", "Each answer card was looked up in the signal map, built once before launch. Every card drops one to three tags, each with a weight."],
  ["Tags merge into orbs", "Tags from different games add up (two games agreeing count for more than one), repeats within a game give less each time, and opposite answers partly cancel. Weak orbs stay: no signal is thrown away."],
  ["The AI adds sparks", "In the same call that wrote the vibe profile, the AI read all the answers together and nudged up to six tags, by 20 at most, with a reason for each."],
  ["Orbs settle into traits", "The strongest orbs become each person's top traits."],
  ["Traits link up", "Shared traits, good opposites, and soft clashes with what each person said they don't want."],
  ["The weeks play", "Both social batteries live through 50 simulated weeks of mornings, afternoons, evenings and nights. Easy coffee times light up; crashes and clashes cost points."],
  ["The score fills", "Score = 40% rhythm + 60% fit, worked out from both sides. The lower side is kept, so it has to work for both people."],
  ["The shortlist and the AI's stamp", "The code shortlists the top five above the minimum score. The AI picks one, and its pick has to be one of the five. If it doesn't answer in time, the code's top pick wins."],
] as const;
const AUTO_MS = 6500;
const pct = (n: number) => `${Math.round(n * 100)}`;

const Chip = ({ label, weight, delay }: { label: string; weight: number; delay: number }) => (
  <span className="brain-chip inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold text-espresso" style={{ animationDelay: `${delay}s`, background: weight >= 0 ? "var(--color-mint)" : "var(--color-blush)" }}>
    {label}<span className="opacity-70">{weight > 0 ? "+" : ""}{weight.toFixed(1)}</span>
  </span>
);

function Side({ who, side, step }: { who: PersonBreakdown; side: "left" | "right"; step: number }) {
  return (
    <section className={`brain-side flex min-h-0 flex-col ${side === "right" ? "lg:text-right" : ""}`} aria-label={who.name}>
      <p className="text-xs font-bold tracking-widest text-steel uppercase">{side === "left" ? "You" : "Your match"}</p>
      <h2 className="text-2xl font-extrabold text-white">{who.name}</h2>
      {step === 1 && (
        <ul className="brain-scroll mt-3 space-y-1.5 overflow-y-auto pr-1">
          {who.merged.map((t, i) => (
            <li key={t.tag} className="brain-pop rounded-lg bg-white/8 px-3 py-1.5" style={{ animationDelay: `${i * 0.04}s` }}>
              <p className="font-bold text-white">{t.label} <span className="text-[#ffd27a] tabular-nums">{t.s}</span></p>
              <p className="text-xs text-steel">from {t.games.join(", ").replaceAll("_", " ")}{t.against ? ` · ${t.against} against` : ""}</p>
            </li>
          ))}
        </ul>
      )}
      {step === 0 && (
        <ul className="brain-scroll mt-3 space-y-2 overflow-y-auto pr-1">
          {who.cards.map((c, i) => (
            <li key={`${c.game}${c.card}${c.answer}`} className="rounded-lg bg-white/8 px-3 py-2">
              <p className="text-sm leading-snug text-milk">{c.label}</p>
              {<div className={`mt-1.5 flex flex-wrap gap-1 ${side === "right" ? "lg:justify-end" : ""}`}>{c.tags.map((t) => <Chip key={t.tag} label={t.tag.replaceAll("_", " ")} weight={t.weight} delay={0.04 * i} />)}</div>}
            </li>
          ))}
        </ul>
      )}
      {step === 2 && (
        <ul className="mt-3 space-y-2">
          {who.adjustments.length ? who.adjustments.map((a, i) => (
            <li key={a.tag} className="brain-pop rounded-lg bg-white/8 px-3 py-2" style={{ animationDelay: `${0.2 + i * 0.25}s` }}>
              <p className="font-bold text-[#ffd27a]">⚡ {a.label} {a.change > 0 ? "+" : ""}{a.change}</p>
              <p className="text-sm text-milk">{a.reason}</p>
            </li>
          )) : <li className="text-milk">The AI left these signals as they were.</li>}
        </ul>
      )}
      {step >= 3 && (
        <ol className="mt-3 space-y-1.5">
          {who.traits.map((t, i) => (
            <li key={t.tag} data-trait={`${side}-${t.tag}`} className="brain-pop flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 font-bold text-white lg:[.brain-side:last-child_&]:flex-row-reverse" style={{ animationDelay: `${i * 0.08}s` }}>
              <span className="h-1.5 rounded-full bg-[#ffd27a]" style={{ width: `${Math.max(8, t.s * 0.6)}px` }} />{t.label}<span className="ml-auto text-sm font-normal text-steel lg:[.brain-side:last-child_&]:mr-auto lg:[.brain-side:last-child_&]:ml-0">{t.s}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** The orbs: each person's pooled tags, sized by strength, spiralling out from their half of the brain. */
function Orbs({ b, sparks }: { b: Breakdown; sparks: boolean }) {
  const W = 520;
  const H = 400;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Each person's tags as orbs. Bigger orbs are stronger signals.">
      <path d="M260 30C150 20 70 70 60 160c-40 30-30 110 20 130 10 60 90 90 180 80 90 10 170-20 180-80 50-20 60-100 20-130C450 70 370 20 260 30Z" fill="none" stroke="rgb(255 255 255 / 0.15)" strokeWidth={3} strokeDasharray="6 8" />
      <path d="M260 34V366" stroke="rgb(255 255 255 / 0.12)" strokeWidth={2} />
      {b.people.map((p, side) => {
        const cx = side ? 375 : 145;
        const adjusted = new Set(p.adjustments.map((a) => a.tag));
        return p.merged.slice(0, 26).map((t, i) => {
          const a = i * 2.39996;
          const d = 27 * Math.sqrt(i);
          const x = cx + Math.cos(a) * d * (side ? 1 : -1);
          const y = 200 + Math.sin(a) * d * 1.15;
          const r = 5 + (t.s / 100) * 19;
          return (
            <g key={`${side}${t.tag}`} className="brain-orb" style={{ animationDelay: `${i * 0.05 + side * 0.3}s` }}>
              <title>{`${t.label}: ${t.s} from ${t.games.join(", ")}`}</title>
              <circle cx={x} cy={y} r={r} fill={side ? "var(--color-green)" : "var(--color-signal)"} fillOpacity={0.35 + t.conf * 0.5} stroke="#fff" strokeOpacity={0.5} />
              {r > 15 && <text x={x} y={y + 4} textAnchor="middle" className="pointer-events-none fill-white text-[10px] font-bold">{t.s}</text>}
              {sparks && adjusted.has(t.tag) && <text x={x + r - 2} y={y - r + 6} className="brain-spark text-[16px]">⚡</text>}
            </g>
          );
        });
      })}
    </svg>
  );
}

/** Lines between the two people's top traits: shared, good opposites, and clashes. */
function Links({ b }: { b: Breakdown }) {
  const [me, them] = b.people;
  const shared = [...new Set([...b.fit.mine.fit.why.shared, ...b.fit.theirs.fit.why.shared])];
  // The same pair can come from both sides, in either order.
  const opposites = [...new Set([...b.fit.mine.fit.why.opposites, ...b.fit.theirs.fit.why.opposites].map((p) => p.split("+").sort().join("+")))];
  const clashes = [...new Set([...b.fit.mine.fit.why.clashes, ...b.fit.theirs.fit.why.clashes])];
  const label = (t: string) => me.merged.find((m) => m.tag === t)?.label ?? them.merged.find((m) => m.tag === t)?.label ?? t.replaceAll("_", " ");
  const row = (kind: string, color: string, items: string[], text: (t: string) => string) => (
    <div>
      <p className="text-xs font-bold tracking-widest uppercase" style={{ color }}>{kind}</p>
      <ul className="mt-2 space-y-2">
        {items.length ? items.map((t, i) => (
          <li key={t} className="brain-link flex items-center gap-2 font-bold text-white" style={{ animationDelay: `${i * 0.2}s` }}>
            <span className="h-0.5 flex-1 rounded" style={{ background: color }} />
            <span className="rounded-full px-3 py-1" style={{ boxShadow: `inset 0 0 0 2px ${color}` }}>{text(t)}</span>
            <span className="h-0.5 flex-1 rounded" style={{ background: color }} />
          </li>
        )) : <li className="text-center text-steel">None</li>}
      </ul>
    </div>
  );
  return (
    <div className="space-y-5">
      {row("Shared", "#8cc84b", shared, label)}
      {row("Good opposites", "#ffd27a", opposites, (p) => p.split("+").map(label).join(" ↔ "))}
      {row("Soft clashes", "#ff8a8a", clashes, label)}
    </div>
  );
}

function Bar({ label, value, weight, color }: { label: string; value: number; weight: number; color: string }) {
  return (
    <div>
      <div className="flex justify-between text-sm font-bold text-milk"><span>{label} × {pct(weight)}%</span><span>{pct(value)}</span></div>
      <div className="mt-1 h-3 overflow-hidden rounded-full bg-white/10"><div className="brain-fill h-full rounded-full" style={{ width: `${value * 100}%`, background: color }} /></div>
    </div>
  );
}

function Score({ b }: { b: Breakdown }) {
  const { score, rhythm } = b;
  const side = (key: "mine" | "theirs", title: string) => {
    const kept = score.kept === key;
    return (
      <div className={`rounded-2xl p-4 ${kept ? "bg-white/12 ring-2 ring-[#ffd27a]" : "bg-white/5 opacity-75"}`}>
        <p className="font-bold text-white">{title}{kept && <span className="ml-2 rounded-full bg-[#ffd27a] px-2 py-0.5 text-xs text-espresso">kept (lower)</span>}</p>
        <div className="mt-3 space-y-2">
          <Bar label="Rhythm" value={rhythm.score} weight={score.weights.score.rhythm} color="#ffd27a" />
          <Bar label="Fit" value={b.fit[key].fit.fit} weight={score.weights.score.fit} color={key === "mine" ? "var(--color-signal)" : "var(--color-green)"} />
        </div>
        <p className="mt-3 text-3xl font-extrabold text-white tabular-nums">{pct(score[key])}<span className="text-base text-steel"> / 100</span></p>
        <dl className="mt-2 grid grid-cols-5 gap-1 text-center text-[11px] text-steel">
          {Object.entries(b.fit[key].fit.parts).map(([k, v]) => <div key={k}><dt className="truncate">{k}</dt><dd className="font-bold text-milk">{pct(v)}</dd></div>)}
        </dl>
      </div>
    );
  };
  return (
    <div className="space-y-3">
      {side("mine", `How ${b.people[1].name} suits ${b.people[0].name}`)}
      {side("theirs", `How ${b.people[0].name} suits ${b.people[1].name}`)}
      <p className="text-center text-lg font-bold text-white">Final score <span className="text-[#ffd27a]">{pct(score.final)}</span> <span className="text-sm font-normal text-steel">(minimum to match: {pct(score.min)})</span></p>
    </div>
  );
}

function Shortlist({ b }: { b: Breakdown }) {
  const model = b.pick.by.toLowerCase();
  const by = b.pick.by === "code" ? "Picked by code" : model.includes("gemma") ? "Picked by Gemma" : model.includes("gemini") ? "Picked by Gemini Flash" : "Picked by Groq";
  return (
    <div className="space-y-4">
      <ul className="grid gap-2">
        {b.shortlist.map((c, i) => (
          <li key={c.ticket} className={`brain-pop relative flex items-center gap-3 rounded-xl px-4 py-2.5 ${c.picked ? "bg-foam text-espresso" : "bg-white/8 text-milk"}`} style={{ animationDelay: `${i * 0.15}s` }}>
            <span className="grid size-9 place-items-center rounded-full bg-espresso font-extrabold text-white">{c.ticket}</span>
            <span className="font-bold">{c.name ?? "Another person"}</span>
            <span className="ml-auto text-sm tabular-nums">score {pct(c.score)} · rhythm {pct(c.rhythm)}</span>
            {c.picked && <span className="brain-stamp absolute -top-3 right-4 rotate-[-8deg] rounded-md border-[3px] border-signal bg-foam px-2 py-0.5 text-sm font-extrabold tracking-wider text-signal uppercase">{by}</span>}
          </li>
        ))}
      </ul>
      {b.pick.reasons.length > 0 && <ul className="space-y-1.5">{b.pick.reasons.map((r) => <li key={r} className="text-milk">“{r}”</li>)}</ul>}
      {b.pick.runner_up && <p className="text-sm text-steel">Runner-up: ticket {b.pick.runner_up}</p>}
      <p className="text-sm text-steel">
        Timings: {Object.entries(b.timings).filter(([k]) => k.endsWith("_ms")).map(([k, v]) => `${k.replace("_ms", "")} ${(v / 1000).toFixed(1)}s`).join(" · ")}
      </p>
    </div>
  );
}

export function BrainView({ breakdown: b, reveal }: { breakdown: Breakdown; reveal: Reveal | null }) {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const last = step >= STEPS.length - 1;
  useEffect(() => {
    if (!playing || last) return;
    const t = setTimeout(() => setStep((s) => s + 1), AUTO_MS);
    return () => clearTimeout(t);
  }, [playing, last, step]);
  const auto = playing && !last;
  const go = (s: number) => setStep(Math.max(0, Math.min(STEPS.length - 1, s)));
  const [title, about] = STEPS[step];

  return (
    <div className="brain flex flex-1 flex-col gap-5 rounded-[1.25rem] bg-espresso p-5 text-milk lg:p-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-widest text-steel uppercase">Step {step + 1} of {STEPS.length} · algorithm {b.algo_version} · map {b.map_version}</p>
          <h1 aria-live="polite" className="text-3xl font-extrabold text-white lg:text-4xl">{title}</h1>
          <p className="mt-1 max-w-3xl text-milk/85">{about}</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => go(step - 1)} disabled={step === 0} className="min-h-11 rounded-lg border border-white/30 px-4 font-bold text-white disabled:opacity-40">Back</button>
          <button type="button" onClick={() => { if (last) setStep(0); setPlaying(!auto); }} className="min-h-11 min-w-24 rounded-lg bg-signal px-4 font-bold text-white">{auto ? "Pause" : "Play"}</button>
          <button type="button" onClick={() => go(step + 1)} disabled={step === STEPS.length - 1} className="min-h-11 rounded-lg border border-white/30 px-4 font-bold text-white disabled:opacity-40">Next</button>
        </div>
      </div>
      <ol className="flex gap-1.5" aria-label="Steps">
        {STEPS.map(([s], i) => (
          <li key={s} className="flex-1"><button type="button" aria-label={s} aria-current={i === step ? "step" : undefined} onClick={() => go(i)} className={`h-2 w-full rounded-full ${i <= step ? "bg-[#ffd27a]" : "bg-white/15"}`} /></li>
        ))}
      </ol>

      <div key={step} className="brain-stage grid min-h-0 flex-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.7fr)_minmax(0,1fr)]">
        <Side who={b.people[0]} side="left" step={step} />
        <div className="flex min-h-0 flex-col justify-center">
          {step >= 1 && step <= 3 && <Orbs b={b} sparks={step >= 2} />}
          {step === 0 && (
            <div className="grid place-items-center gap-2 text-center">
              <p className="brain-pop text-7xl font-extrabold text-[#ffd27a] tabular-nums">{b.people.reduce((n, p) => n + p.cards.reduce((m, c) => m + c.tags.length, 0), 0)}</p>
              <p className="text-lg text-milk">tags dropped by {b.people[0].cards.length + b.people[1].cards.length} answer cards</p>
              <p className="max-w-sm text-sm text-steel">Next, tags with the same name merge into one orb per person.</p>
            </div>
          )}
          {step === 4 && <Links b={b} />}
          {step === 5 && (
            <div className="rounded-2xl bg-foam p-4 lg:p-6">
              <Waves weeks={b.rhythm.weeks} outcomes={b.rhythm.outcomes} names={[b.people[0].name, b.people[1].name]} play />
              <p className="mt-3 text-sm text-mocha">Rhythm score <strong className="text-espresso">{pct(b.rhythm.score)}</strong> over 50 weeks · {Object.entries(b.rhythm.counts).map(([k, v]) => `${k.replaceAll("_", " ")} ${v}`).join(" · ")}</p>
            </div>
          )}
          {step === 6 && <Score b={b} />}
          {step === 7 && <Shortlist b={b} />}
        </div>
        <Side who={b.people[1]} side="right" step={step} />
      </div>
      {step === 7 && reveal && <p className="text-center text-milk/80">The reveal was written by {reveal.by === "template" ? "the template (no AI answered in time)" : reveal.by}.</p>}
    </div>
  );
}
