"use client";

import { useEffect, useRef, useState } from "react";
import { plantOf, type Question, type Stage, stageAt } from "@/lib/answers";
import type { Json } from "@/lib/supabase/types";
import { Heart, Steam } from "./guard";

const INK = "var(--color-espresso)";
const GREEN = "var(--color-green)";
const LIGHT = "#3f9a7f";
const UNRIPE = "#a9b77a";
/** Real coffee cherries ripen red, but red ones with faces looked menacing. Ours ripen to a happy green. */
const RIPE = "#8cc84b";
const X = 235;
const SOIL = 238;
/** How much the plant grows in a second. It follows the slider, and the mug pours until it has caught up. */
const SPEED = 42;

const clamp = (n: number) => Math.min(1, Math.max(0, n));
/** The trunk's height at each stage, straight lines in between. */
const HEIGHTS = [0, 34, 92, 142, 176];
const heightAt = (growth: number) => {
  const at = (growth / 100) * 4;
  const i = Math.min(3, Math.floor(at));
  return HEIGHTS[i] + (HEIGHTS[i + 1] - HEIGHTS[i]) * (at - i);
};
/** Pairs of leaves: how high they sit, their size on a full tree, and how far they droop. */
const TIERS = [[40, 1.75, 12], [63, 1.7, 4], [86, 1.5, -5], [109, 1.28, -14], [131, 1, -24], [152, 0.75, -36]];
/** Cherries hang under the leaves: the first at about 60, the last just before 100. */
const CHERRIES = TIERS.slice(0, 5).flatMap(([y, size], tier) =>
  [-34, -15, 15, 34, -54, 54].slice(0, tier > 2 ? 4 : 6).map((x, i) => ({ x: X + x * size * 0.72, y: SOIL - y + 12 + (i % 3) * 4, at: 60 + ((tier * 7 + i * 11) % 29) })),
);

const Leaf = ({ y, size, angle, side, fill }: { y: number; size: number; angle: number; side: 1 | -1; fill: string }) => (
  <g transform={`translate(${X} ${y}) scale(${side * size} ${size}) rotate(${angle})`}>
    <path d="M0 0C10-17 34-20 52-3 36 11 12 12 0 0Z" fill={fill} vectorEffect="non-scaling-stroke" />
    <path d="M6-1Q24-7 40-3" fill="none" strokeWidth={2} opacity={0.5} vectorEffect="non-scaling-stroke" />
  </g>
);

function Tree({ growth }: { growth: number }) {
  const height = heightAt(growth);
  const top = SOIL - height;
  const bean = clamp(1 - growth / 10);
  return (
    <>
      {bean > 0 && (
        <g transform={`translate(${X} ${SOIL - 9}) rotate(64) scale(${0.5 + bean / 2})`}>
          <ellipse rx={13} ry={18} fill={UNRIPE} />
          <path d="M0-17q-7 8 0 17t0 17" fill="none" strokeWidth={2.5} />
        </g>
      )}
      {growth > 1 && (
        <g className="plant-top">
          <path d={`M${X} ${SOIL}V${top}`} strokeWidth={7 + growth * 0.07} />
          <path d={`M${X} ${SOIL}V${top}`} stroke={growth < 40 ? LIGHT : "var(--color-brew-dark)"} strokeWidth={2 + growth * 0.07} />
          {TIERS.map(([y, full, angle], i) => {
            const size = full * clamp((height - y + 10) / 50) * (0.55 + growth / 220);
            return size > 0.03 && ([-1, 1] as const).map((side) => <Leaf key={`${i}${side}`} y={SOIL - y} size={size} angle={angle} side={side} fill={(i + (side > 0 ? 1 : 0)) % 2 ? GREEN : LIGHT} />);
          })}
          {([-1, 1] as const).map((side) => <Leaf key={side} y={top + 2} size={clamp(growth / 14) * 0.62} angle={-42} side={side} fill={LIGHT} />)}
          <g strokeWidth={2.5}>
            {CHERRIES.map((c, i) => {
              const size = clamp((growth - c.at) / 7);
              const ripe = growth > c.at + 10 || growth === 100;
              return size > 0 && (
                <g key={i} className="plant-cherry">
                  <g transform={`translate(${c.x} ${c.y}) scale(${size})`}>
                    <path d="M0-7V-12" />
                    <circle r={8} fill={ripe ? RIPE : UNRIPE} />
                    {ripe && <path d="M-5.5 2.5h.1M5.5 2.5h.1" stroke="#f4a3a8" strokeWidth={3.2} />}
                    <path d="M-3-1v.1M3-1v.1" stroke="#fff" strokeWidth={2.6} />
                    <path d="M-2 2.5q2 2 4 0" stroke="#fff" strokeWidth={1.4} fill="none" />
                  </g>
                </g>
              );
            })}
          </g>
        </g>
      )}
    </>
  );
}

/** The team's "coffee plant" question: how long someone's longest relationship lasted, without asking for a number. */
export function Plant({ q, value, onChange }: { q: Question; value?: Json; onChange: (v: Json) => void }) {
  const stages = q.options as Stage[];
  const { growth, brewing } = plantOf(value);
  const target = growth ?? 0;
  const [shown, setShown] = useState(target);
  const level = useRef(target);
  useEffect(() => {
    if (level.current === target) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let last: number | null = null;
    let frame = requestAnimationFrame(function step(t) {
      const gone = last === null ? 0 : (t - last) / 1000;
      last = t;
      const now = level.current;
      // Going back is quicker, because nobody waits for a plant to shrink.
      level.current = still ? target : now < target ? Math.min(target, now + gone * SPEED) : Math.max(target, now - gone * SPEED * 3);
      setShown(level.current);
      if (level.current !== target) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [target]);

  const pouring = shown < target;
  const stage = stageAt(stages, target);
  const set = (n: number) => onChange({ growth: n, brewing });
  return (
    <div className="space-y-4">
      <div className="plant-scene overflow-hidden rounded-2xl border-[3px] border-espresso">
        <svg viewBox="0 0 400 310" className="mx-auto block h-60 w-full sm:h-72" aria-hidden>
          <rect x={-400} y={290} width={1200} height={24} fill="var(--color-brew)" />
          <path d="M-400 290H800" stroke={INK} strokeWidth={4} />
          <g stroke={INK} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round">
            <g transform="translate(0 14)">
            <path className={`plant-pour ${pouring ? "is-pouring" : ""}`} d="M140 95C176 100 196 150 204 236" stroke="var(--color-brew-dark)" strokeWidth={9} fill="none" strokeLinecap="butt" />
            <path d="M88-30V34" strokeWidth={3} />
            <g className={`plant-mug ${pouring ? "is-pouring" : ""}`}>
              {brewing && <Steam at="translate(-18 -22) scale(.72)" />}
              <path d="M58 64H46a15 15 0 0 0 0 32h14" fill="none" strokeWidth={12} />
              <path d="M58 64H46a15 15 0 0 0 0 32h14" fill="none" stroke="#fff" strokeWidth={5} />
              <path d="M114 96L143 62" strokeWidth={15} />
              <path d="M114 96L143 62" stroke="#fff" strokeWidth={7} />
              <path d="M130 52L153 70" strokeWidth={11} />
              <path d="M130 52L153 70" stroke="var(--color-signal)" strokeWidth={4} />
              <path d="M58 50h60v42a20 20 0 0 1-20 20H78a20 20 0 0 1-20-20Z" fill="#fff" />
              <ellipse cx={88} cy={50} rx={30} ry={7} fill="var(--color-brew-dark)" />
              <path d="M60 50Q88 6 116 50" fill="none" strokeWidth={3} />
              <Heart at="translate(88 84) scale(1.2)" />
            </g>
            </g>
            <path d="M190 236h90l-11 52h-68Z" fill="var(--color-signal)" />
            <ellipse cx={X} cy={SOIL} rx={42} ry={8} fill="#5f3013" />
            <g className={pouring ? undefined : "plant-settled"}><Tree growth={shown} /></g>
            {shown === 100 && [[-62, 92, 0], [64, 80, 0.9], [8, 46, 1.7]].map(([x, y, delay]) => (
              <g key={x} className="plant-heart" style={{ animationDelay: `${delay}s` }}><Heart at={`translate(${X + x} ${y}) scale(.9)`} outlined /></g>
            ))}
            <path d="M184 238Q235 258 286 238V252Q235 272 184 252Z" fill="#e0444d" />
            <Heart at={`translate(${X} 274) scale(.8)`} fill="#fff" />
          </g>
        </svg>
      </div>
      <div>
        <p role="status" className="min-h-9 text-center text-xl text-mocha lg:text-2xl">
          {growth === null ? "Slide the bean to water it" : <><strong className="font-extrabold text-espresso">{stage.label}:</strong> {stage.hint}</>}
        </p>
        <input type="range" min={0} max={100} value={target} aria-label={q.prompt} aria-valuetext={growth === null ? "Not answered yet" : `${stage.label}: ${stage.hint}`}
          onChange={(e) => set(Number(e.target.value))} className="bean-slider" style={{ "--grown": `${target}%` } as React.CSSProperties} />
        <div className="grid grid-cols-5">
          {stages.map((s, i) => (
            <button key={s.id} type="button" aria-pressed={growth !== null && stage === s} onClick={() => set((i / (stages.length - 1)) * 100)}
              className={`min-h-11 rounded-lg px-0.5 text-xs leading-tight font-bold sm:text-sm ${i === 0 ? "text-left" : i === stages.length - 1 ? "text-right" : "text-center"} ${growth !== null && stage === s ? "text-green" : "text-mocha hover:text-espresso"}`}>{s.label}</button>
          ))}
        </div>
      </div>
      <button type="button" role="switch" aria-checked={brewing} onClick={() => onChange({ growth, brewing: !brewing })} className="flex min-h-12 w-full items-center gap-4 rounded-xl border-2 border-mist px-4 py-2 text-left hover:border-steel">
        <span aria-hidden className={`flex h-7 w-12 shrink-0 rounded-full p-1 transition-colors ${brewing ? "bg-green" : "bg-steel"}`}><span className={`size-5 rounded-full bg-white transition-transform ${brewing ? "translate-x-5" : ""}`} /></span>
        <span><strong className="text-espresso">Still brewing?</strong> <span className="text-mocha">I&apos;m in something now, or just out of it. Optional.</span></span>
      </button>
      <p className="text-sm text-mocha">This only helps us find your match. They won&apos;t see it, and our AI never reads it.</p>
    </div>
  );
}
