"use client";

import { useState } from "react";
import {
  batteryOf, briefcaseOf, DRAIN, limits, MAX_TEXT, type Option, packedItems, type Question, type Scene, sceneChoice, type Tab, textOf,
} from "@/lib/answers";
import type { Json } from "@/lib/supabase/types";
import { DateScene } from "./date-scene";
import { control } from "./ui";

type Props = { q: Question; value?: Json; onChange: (v: Json) => void };
const chosen = (on: boolean) => (on ? "border-green bg-green text-white" : "border-steel bg-foam text-ink hover:bg-mist/50");
const chip = "min-h-11 rounded-lg border px-4 text-base font-semibold transition-colors disabled:opacity-40";
const scenesOf = (value?: Json) => (value as { scenes?: Record<string, Json> } | undefined)?.scenes ?? {};

/** The case has ten pockets. Each one shows an item, or waits for one. */
function Briefcase({ q, value, onChange }: Props) {
  const items = packedItems(value);
  const { items: options, scenes } = briefcaseOf(q);
  const [min, max] = limits(q);
  const shown = scenes.filter((s) => s.min_items <= items.length).length;
  return (
    <>
      <div className="w-full">
        <div aria-hidden className="mx-auto h-5 w-28 rounded-t-xl border-[6px] border-b-0 border-espresso" />
        <ul aria-label="In your briefcase" className="grid min-h-20 grid-cols-2 gap-2 rounded-xl border-[6px] border-espresso bg-brew-dark p-3 sm:grid-cols-5">
          {Array.from({ length: max }, (_, i) => (
            <li key={i} className={`grid min-h-11 place-items-center rounded-lg px-2 text-center text-sm leading-tight sm:min-h-14 ${items[i] ? "bg-milk font-bold text-espresso" : "border-2 border-dashed border-milk/40 max-sm:hidden"}`}>
              {items[i] && (options.find((o) => o.id === items[i])?.label ?? items[i])}
            </li>
          ))}
        </ul>
      </div>
      <div role="group" aria-label={q.prompt} className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = items.includes(o.id);
          const next = on ? items.filter((i) => i !== o.id) : [...items, o.id];
          return (
            <button key={o.id} type="button" aria-pressed={on} disabled={!on && items.length >= max}
              onClick={() => onChange({ items: next, scenes: scenesOf(value) })} className={`${chip} ${chosen(on)}`}>
              {o.label}
            </button>
          );
        })}
      </div>
      <p role="status" className="text-mocha">
        {items.length < min
          ? `${items.length} packed. Add at least ${min - items.length} more.`
          : `${items.length} of ${max} packed. You'll play ${shown} scenes with them${shown < scenes.length ? ". Pack more to unlock more." : "."}`}
      </p>
    </>
  );
}

/** One scene from the trip: they answer with something they packed. */
export function SceneInput({ q, scene, value, onChange }: Props & { scene: Scene }) {
  const { items: options } = briefcaseOf(q);
  const items = packedItems(value);
  const picked = sceneChoice(value, scene.id);
  return (
    <div role="group" aria-label={scene.text} className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {items.map((id) => (
        <button key={id} type="button" aria-pressed={picked === id} onClick={() => onChange({ items, scenes: { ...scenesOf(value), [scene.id]: id } })}
          className={`min-h-16 rounded-xl border-2 px-3 text-lg font-bold transition-colors lg:min-h-24 ${chosen(picked === id)}`}>
          {options.find((o) => o.id === id)?.label ?? id}
        </button>
      ))}
    </div>
  );
}

function Tabs({ q, value, onChange }: Props) {
  const tabs = q.options as Tab[];
  const [open, setOpen] = useState(tabs[0].id);
  const tab = tabs.find((t) => t.id === open)!;
  const move = (e: React.KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    const next = tabs[(tabs.indexOf(tab) + step + tabs.length) % tabs.length].id;
    setOpen(next);
    document.getElementById(`tab-${next}`)?.focus();
  };
  return (
    <div>
      <div role="tablist" aria-label={q.prompt} onKeyDown={move} className="flex gap-1">
        {tabs.map((t) => (
          <button key={t.id} id={`tab-${t.id}`} role="tab" type="button" aria-selected={t.id === open} aria-controls="tab-panel" tabIndex={t.id === open ? 0 : -1} onClick={() => setOpen(t.id)}
            className={`min-h-12 flex-1 rounded-t-xl px-2 text-sm font-bold transition-colors sm:text-base ${t.id === open ? "bg-green text-white" : "bg-mist/70 text-mocha hover:bg-mist"}`}>
            {textOf(value, t.id).trim() && "✓ "}{t.label}
          </button>
        ))}
      </div>
      <div id="tab-panel" role="tabpanel" aria-labelledby={`tab-${open}`} className="rounded-b-xl bg-green p-4 sm:p-6">
        <label className="block space-y-3 text-lg font-bold text-white">
          <span>{tab.hint}</span>
          <textarea key={tab.id} rows={6} maxLength={MAX_TEXT} value={textOf(value, tab.id)} onChange={(e) => onChange({ ...(value as Record<string, Json>), [tab.id]: e.target.value })} className={`${control} py-3 font-normal`} />
        </label>
      </div>
      <p className="mt-4 text-mocha">Answer at least one. Skip anything you&apos;d rather not share. Your match won&apos;t see what you write here.</p>
    </div>
  );
}

const SIZES: [number, string][] = [
  [20, "Tiny: one good conversation is plenty"], [45, "Small: a quiet evening with a few people"],
  [70, "Medium: a party, then a day off"], [90, "Big: bring everyone"], [100, "Endless: the party is wherever I am"],
];
const DRAIN_SECONDS = [14, 9, 5.5, 3, 1.5];

function Battery({ value, onChange }: Props) {
  const { capacity, drain } = batteryOf(value);
  const size = SIZES.find(([n]) => capacity <= n)![1];
  const colour = capacity < 35 ? "var(--color-signal)" : capacity < 65 ? "var(--color-brew)" : "var(--color-green)";
  return (
    <div className="space-y-8">
      <div aria-hidden className="mx-auto flex w-full max-w-xl items-center">
        <div className="h-24 flex-1 rounded-2xl border-[7px] border-espresso bg-foam p-2 sm:h-32">
          <div className="h-full" style={{ width: `${Math.max(capacity, 6)}%` }}>
            <div key={drain} className={`h-full origin-left rounded-lg ${drain ? "battery-fill" : ""}`} style={{ background: colour, animationDuration: drain ? `${DRAIN_SECONDS[drain - 1]}s` : undefined }} />
          </div>
        </div>
        <div className="h-12 w-4 rounded-r-lg bg-espresso" />
      </div>
      <label className="block">
        <span className="text-xl font-bold text-espresso">How big is it?</span>
        <input type="range" min={0} max={100} step={5} value={capacity} aria-valuetext={size}
          onChange={(e) => onChange({ capacity: Number(e.target.value), drain })} className="mt-2 h-11 w-full accent-green" />
        <span className="block text-mocha">{size}</span>
      </label>
      <div role="group" aria-labelledby="drain">
        <p id="drain" className="text-xl font-bold text-espresso">How fast does it drain around people?</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {DRAIN.map((d, i) => (
            <button key={d} type="button" aria-pressed={drain === i + 1} onClick={() => onChange({ capacity, drain: i + 1 })} className={`${chip} ${chosen(drain === i + 1)}`}>{d}</button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Renders whatever is in question_bank, so changing a question's words or options needs no code. */
export function QuestionInput({ q, value, onChange }: Props) {
  if (q.kind === "briefcase") return <Briefcase q={q} value={value} onChange={onChange} />;
  if (q.kind === "tabs") return <Tabs q={q} value={value} onChange={onChange} />;
  if (q.kind === "battery") return <Battery q={q} value={value} onChange={onChange} />;
  if (q.kind === "free_text")
    return <textarea aria-label={q.prompt} rows={5} maxLength={MAX_TEXT} value={textOf(value)} onChange={(e) => onChange({ text: e.target.value })} className={`${control} py-3`} />;

  const options = (q.options ?? []) as Option[];
  const picked = Array.isArray(value) ? (value as string[]) : [];
  const [, max] = limits(q);
  const one = q.kind === "pick_one";
  const toggle = (id: string) => onChange(one ? [id] : picked.includes(id) ? picked.filter((p) => p !== id) : [...picked, id]);
  const pictures = options.some((o) => o.art);
  return (
    <div role="group" aria-label={q.prompt} className={pictures ? "grid grid-cols-2 gap-3 sm:grid-cols-4 lg:gap-4" : "flex flex-wrap gap-2"}>
      {options.map((o) => {
        const on = picked.includes(o.id);
        return (
          <button key={o.id} type="button" aria-pressed={on} disabled={!on && !one && picked.length >= max} onClick={() => toggle(o.id)}
            className={pictures ? `flex flex-col overflow-hidden rounded-xl border-4 text-left font-bold transition-colors ${on ? "border-green bg-green text-white" : "border-mist bg-foam text-ink hover:border-steel"}` : `${chip} ${chosen(on)}`}>
            {o.art && <DateScene art={o.art} />}
            <span className={pictures ? "block px-3 py-2.5 leading-tight" : undefined}>{o.emoji && <span aria-hidden>{o.emoji} </span>}{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
