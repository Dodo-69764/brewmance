"use client";

import { useRef, useState } from "react";
import { COINS, coinsOf, type Jar, PER_DROP, type Question } from "@/lib/answers";
import type { Json } from "@/lib/supabase/types";
import { Heart } from "./guard";

const INK = "var(--color-espresso)";
const RED = "var(--color-signal)";
const GREEN = "var(--color-green)";
const BREW = "var(--color-brew)";
const GOLD = "#ffd27a";

/** A drawing for each kind of love. The names are the headings in supabase/questions/jars.txt. */
const ICONS: Record<string, React.ReactNode> = {
  words: <><path d="M5 12h38v27H5Z" fill="#fff" /><path d="M5 12l19 15 19-15" fill="none" /><Heart at="translate(24 33) scale(.7)" /></>,
  surprise: <><path d="M12 17h24l-3 27H15Z" fill="#fff" /><path d="M14 26h20l-1 9H15Z" fill={BREW} /><path d="M9 11h30v6H9Z" fill={RED} /><path d="M20 6q-3-2 0-5M28 6q-3-2 0-5" stroke={BREW} fill="none" /></>,
  acts: <><path d="M13 22Q24-6 35 22" fill="none" /><path d="M5 22h38l-5 21H10Z" fill={BREW} /><path d="M17 22l2 21M31 22l-2 21M7 32h34" strokeWidth={2} /></>,
  gifts: <><path d="M8 21h32v22H8Z" fill={GREEN} /><path d="M5 13h38v9H5Z" fill={GREEN} /><path d="M24 13v30" stroke={GOLD} strokeWidth={5} /><path d="M24 13C10 12 12 2 18 4q5 2 6 9 1-7 6-9c6-2 8 8-6 9Z" fill={RED} /></>,
  time: <><rect x={13} y={3} width={22} height={42} rx={5} fill="#8ec5d6" /><path d="M21 39h6" /><path d="M6 42L42 6" stroke="#fff" strokeWidth={8} /><path d="M6 42L42 6" stroke={RED} strokeWidth={4} /></>,
  touch: <><path d="M2 27l10-9 12 6 12-6 10 9-9 13H11Z" fill="var(--color-peach)" /><path d="M24 24l-8 8q4 4 9-1l9 8M24 24l10 8" fill="none" /><Heart at="translate(24 8) scale(.75)" /></>,
  adventure: <><path d="M4 11l13-5 14 5 13-5v31l-13 5-14-5-13 5Z" fill="#f2e2b8" /><path d="M17 6v31M31 11v31" strokeWidth={2} /><path d="M9 31q5-9 11-5t9-7" stroke={RED} strokeDasharray="3 4" fill="none" /><path d="M34 15l5 5M39 15l-5 5" stroke={RED} /></>,
  family: <><path d="M9 22v21h30V22" fill="#fff" /><path d="M3 24L24 5l21 19Z" fill={RED} /><path d="M19 43V32h10v11" fill={BREW} /><Heart at="translate(24 19) scale(.6)" fill="#fff" /></>,
  goals: <><circle cx={22} cy={27} r={18} fill="#fff" /><circle cx={22} cy={27} r={11} fill={RED} /><circle cx={22} cy={27} r={4} fill="#fff" /><path d="M22 27L41 8M36 3v9h9" stroke={GREEN} fill="none" /></>,
  space: <><path d="M32 5A20 20 0 1 0 43 30 16 16 0 0 1 32 5Z" fill={GOLD} /><path d="M34 14h8l-8 9h8" fill="none" /></>,
};

const Coin = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden>
    <circle cx={20} cy={20} r={17.5} fill={GOLD} stroke={INK} strokeWidth={3.5} />
    <Heart at="translate(20 21) scale(1.05)" />
  </svg>
);

/** A jar holds up to ten drops, three to a row. */
const PLACES = Array.from({ length: COINS / PER_DROP }, (_, i) => [i % 3, Math.floor(i / 3)]).map(([column, row]) => [16 + column * 15 + (row % 2 ? 2 : 0), 64 - row * 12.5]);
const JarPicture = ({ drops }: { drops: number }) => (
  <svg viewBox="0 0 64 78" className={`h-[4.5rem] shrink-0 overflow-visible ${drops ? "jar-nudge" : ""}`} stroke={INK} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" aria-hidden>
    <path d="M15 14h34q9 4 9 14v37q0 9-9 9H15q-9 0-9-9V28q0-10 9-14Z" fill="#eaf4f5" />
    {PLACES.slice(0, drops).map(([x, y], i) => (
      <g key={i} className="coin-in">
        <circle cx={x} cy={y} r={7.5} fill={GOLD} strokeWidth={2.5} />
        <Heart at={`translate(${x} ${y}) scale(.38)`} />
      </g>
    ))}
    <path d="M13 8h38v7H13Z" fill={drops ? GREEN : "#fff"} />
    <path d="M14 30v22" stroke="#fff" strokeWidth={4} />
  </svg>
);

/** The team's "love coins" question: what makes someone feel loved, and what doesn't. */
export function Coins({ q, value, onChange, onDeal }: { q: Question; value?: Json; onChange: (v: Json) => void; onDeal: () => void }) {
  const jars = q.options as Jar[];
  const coins = coinsOf(q, value);
  const left = COINS - Object.values(coins).reduce((a, b) => a + b, 0);
  const ghost = useRef<HTMLDivElement>(null);
  const [held, setHeld] = useState(false);
  const [over, setOver] = useState<string | null>(null);
  const move = (jar: Jar, by: number) => {
    if (by > left || coins[jar.id] + by < 0) return;
    onChange({ coins: { ...coins, [jar.id]: coins[jar.id] + by }, last: by > 0 ? jar.kind : "" });
  };
  const jarAt = (e: React.PointerEvent) => document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-jar]")?.dataset.jar ?? null;
  const stop = () => { setHeld(false); setOver(null); };
  const follow = (e: React.PointerEvent) => { if (ghost.current) ghost.current.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`; };
  return (
    <div className="space-y-4">
      <div className="coin-tray sticky top-2 z-10 flex min-h-16 items-center justify-between gap-3 rounded-2xl px-4 py-2 text-white">
        <div aria-hidden className={`coin-stack flex touch-none pl-4 select-none sm:pl-2 ${left ? "cursor-grab active:cursor-grabbing" : ""}`}
          onPointerDown={(e) => { if (!left || e.button !== 0) return; e.currentTarget.setPointerCapture(e.pointerId); follow(e); setHeld(true); }}
          onPointerMove={(e) => { if (held) { follow(e); setOver(jarAt(e)); } }}
          onPointerUp={(e) => { const jar = held && jars.find((j) => j.id === jarAt(e)); stop(); if (jar) move(jar, PER_DROP); }}
          onPointerCancel={stop}>
          {Array.from({ length: left / PER_DROP }, (_, i) => <Coin key={i} className="-ml-4 size-9 sm:-ml-2 sm:size-10" />)}
          {!left && <span className="text-lg font-bold">All spent. No refunds on love.</span>}
        </div>
        <p role="status" className="shrink-0 text-right leading-none"><strong className="block text-3xl font-extrabold tabular-nums">{left}</strong><span className="text-sm">left</span></p>
      </div>
      <p className="text-mocha">Tap a jar to drop in {PER_DROP} coins, or drag them over. Leave jars empty if they don&apos;t matter to you.</p>
      <ul className="grid gap-2 sm:grid-cols-2">
        {jars.map((jar) => {
          const n = coins[jar.id];
          return (
            <li key={jar.id} data-jar={jar.id} className={`love-jar flex items-stretch rounded-xl border-2 transition-colors ${n ? "border-green bg-mint/40" : "border-mist bg-foam"} ${over === jar.id ? "is-over" : ""}`}>
              <button type="button" disabled={!left} onClick={() => move(jar, PER_DROP)} aria-label={`${jar.label}: ${n} coins. Add ${PER_DROP}`} className="item flex min-h-24 flex-1 items-center gap-2.5 rounded-xl py-2 pl-3 text-left">
                <svg viewBox="0 0 48 48" className="item-icon size-9 shrink-0 overflow-visible" stroke={INK} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden>{ICONS[jar.kind]}</svg>
                <span className="flex-1 text-sm leading-snug font-semibold">{jar.label}</span>
                <JarPicture drops={n / PER_DROP} />
              </button>
              <div className="grid w-10 shrink-0 place-items-center">
                {n > 0 && (
                  <div className="text-center">
                    <span aria-hidden className="block text-lg font-extrabold text-green tabular-nums">{n}</span>
                    <button type="button" onClick={() => move(jar, -PER_DROP)} aria-label={`Take ${PER_DROP} back from: ${jar.label}`} className="grid size-9 place-items-center rounded-full text-2xl font-bold text-signal hover:bg-signal-soft">−</button>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap gap-x-6">
        <button type="button" disabled={left === COINS} onClick={() => onChange({ coins: {}, last: "" })} className="min-h-11 font-bold text-signal underline-offset-4 hover:underline disabled:opacity-40">Empty all the jars</button>
        <button type="button" onClick={() => onDeal()} className="min-h-11 font-bold text-signal underline-offset-4 hover:underline">Show me different jars</button>
      </div>
      <div ref={ghost} aria-hidden className={`pointer-events-none fixed top-0 left-0 z-50 ${held ? "" : "invisible"}`}><Coin className="size-12 -translate-1/2" /></div>
    </div>
  );
}
