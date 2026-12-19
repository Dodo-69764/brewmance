"use client";

import { useState } from "react";
import {
  briefcaseOf, limits, MAX_TEXT, type Option, packedItems, type Question, type Scene, sceneChoice, type Tab, textOf,
} from "@/lib/answers";
import type { Json } from "@/lib/supabase/types";
import { BatteryInput } from "./battery";
import { DateScene } from "./date-scene";
import { Flags, Phone } from "./games";
import { ItemIcon } from "./item-icon";
import { control } from "./ui";

type Props = { q: Question; value?: Json; onChange: (v: Json) => void };
const chosen = (on: boolean) => (on ? "border-green bg-green text-white" : "border-steel bg-foam text-ink hover:bg-mist/50");
const tile = (on: boolean) => (on ? "border-green bg-mint text-green" : "border-mist bg-foam text-ink hover:border-steel");
const chip = "min-h-11 rounded-lg border px-4 text-base font-semibold transition-colors disabled:opacity-40";
const scenesOf = (value?: Json) => (value as { scenes?: Record<string, Json> } | undefined)?.scenes ?? {};

/** Click or drag things in, and click a pocket to take something out. */
function Briefcase({ q, value, onChange }: Props) {
  const items = packedItems(value);
  const { items: options, scenes } = briefcaseOf(q);
  const [min, max] = limits(q);
  const [over, setOver] = useState(false);
  const shown = scenes.filter((s) => s.min_items <= items.length).length;
  const labelOf = (id: string) => options.find((o) => o.id === id)?.label ?? id;
  const full = items.length >= max;
  const toggle = (id: string) => onChange({ items: items.includes(id) ? items.filter((i) => i !== id) : [...items, id], scenes: scenesOf(value) });
  return (
    <>
      <div
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          const id = e.dataTransfer.getData("text/plain");
          if (options.some((o) => o.id === id) && !items.includes(id) && !full) toggle(id);
        }}
        className={`w-full ${items.length ? (items.length % 2 ? "case-bump-a" : "case-bump-b") : ""}`}
      >
        <div aria-hidden className="mx-auto h-5 w-28 rounded-t-xl border-[6px] border-b-0 border-espresso" />
        <div className={`rounded-2xl border-[6px] border-espresso p-3 transition-colors ${over && !full ? "bg-brew" : "bg-brew-dark"}`}>
          <ul aria-label="In your briefcase" className="grid grid-cols-5 gap-2">
            {Array.from({ length: max }, (_, i) => (
              <li key={i} className={`h-14 rounded-lg sm:h-[4.75rem] ${items[i] ? "bg-milk" : "border-2 border-dashed border-milk/40"}`}>
                {items[i] && (
                  <button type="button" aria-label={`Take out ${labelOf(items[i])}`} title={`${labelOf(items[i])}: click to take it out`} onClick={() => toggle(items[i])} className="grid size-full place-items-center rounded-lg hover:bg-blush">
                    <span key={items[i]} className="item-in"><ItemIcon id={items[i]} className="size-10 sm:size-14" /></span>
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p role="status" className="text-mocha">
        {items.length < min
          ? `${items.length} packed. Add at least ${min - items.length} more.`
          : `${items.length} of ${max} packed. You'll play ${shown} scenes with them${shown < scenes.length ? ". Pack more to unlock more." : "."}`}
      </p>
      <div role="group" aria-label={q.prompt} className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {options.map((o) => {
          const on = items.includes(o.id);
          return (
            <button key={o.id} type="button" aria-pressed={on} disabled={!on && full} onClick={() => toggle(o.id)}
              draggable={!on && !full} onDragStart={(e) => { e.dataTransfer.setData("text/plain", o.id); e.dataTransfer.effectAllowed = "move"; }}
              className={`item flex min-h-24 flex-col items-center justify-center gap-1.5 rounded-xl border-2 px-1.5 py-2 text-center text-sm leading-tight font-semibold transition-colors disabled:opacity-40 ${tile(on)}`}>
              <ItemIcon id={o.id} className="item-icon size-11" />
              {o.label}
            </button>
          );
        })}
      </div>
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
          className={`item flex min-h-28 flex-col items-center justify-center gap-2 rounded-xl border-2 p-3 text-lg leading-tight font-bold transition-colors lg:min-h-36 ${tile(picked === id)}`}>
          <ItemIcon id={id} className="item-icon size-14 lg:size-16" />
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

/** Renders whatever is in question_bank, so changing a question's words or options needs no code. */
export function QuestionInput({ q, value, onChange }: Props) {
  if (q.kind === "briefcase") return <Briefcase q={q} value={value} onChange={onChange} />;
  if (q.kind === "tabs") return <Tabs q={q} value={value} onChange={onChange} />;
  if (q.kind === "battery") return <BatteryInput value={value} onChange={onChange} />;
  if (q.kind === "flags") return <Flags q={q} value={value} onChange={onChange} />;
  if (q.kind === "phone") return <Phone q={q} value={value} onChange={onChange} />;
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
