"use client";

import {
  briefcaseOf, limits, MAX_TEXT, type Option, packedItems, type Question, pickedOf, type Scene, sceneChoice, optionsOf, textOf,
} from "@/lib/answers";
import type { Json } from "@/lib/supabase/types";
import { BatteryInput } from "./battery";
import { Briefcase } from "./briefcase";
import { Coins } from "./coins";
import { DateScene } from "./date-scene";
import { Flags, Phone } from "./games";
import { ItemIcon } from "./item-icon";
import { Plant } from "./plant";
import { Topics } from "./topics";
import { control } from "./ui";

type Props = { q: Question; value?: Json; onChange: (v: Json) => void; /** Deals new cards, or a new question on one tab. */ onDeal: (tab?: string) => void };
const chosen = (on: boolean) => (on ? "border-green bg-green text-white" : "border-steel bg-foam text-ink hover:bg-mist/50");
const tile = (on: boolean) => (on ? "border-green bg-mint text-green" : "border-mist bg-foam text-ink hover:border-steel");
const chip = "min-h-11 rounded-lg border px-4 text-base font-semibold transition-colors disabled:opacity-40";
const scenesOf = (value?: Json) => (value as { scenes?: Record<string, Json> } | undefined)?.scenes ?? {};

/** One scene from the trip: they answer with something they packed. */
export function SceneInput({ q, scene, value, onChange }: Omit<Props, "onDeal"> & { scene: Scene }) {
  const { items: options } = briefcaseOf(q);
  const items = packedItems(value);
  const picked = sceneChoice(value, scene.id);
  return (
    <div role="group" aria-label={scene.text} className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {items.map((id) => (
        <button key={id} type="button" aria-pressed={picked === id} onClick={() => onChange({ ...(value as Record<string, Json>), scenes: { ...scenesOf(value), [scene.id]: id } })}
          className={`item flex min-h-28 flex-col items-center justify-center gap-2 rounded-xl border-2 p-3 text-lg leading-tight font-bold transition-colors lg:min-h-36 ${tile(picked === id)}`}>
          <ItemIcon id={id} className="item-icon size-14 lg:size-16" />
          {options.find((o) => o.id === id)?.label ?? id}
        </button>
      ))}
    </div>
  );
}

/** Renders whatever is in question_bank, so changing a question's words or options needs no code. */
export function QuestionInput({ q, value, onChange, onDeal }: Props) {
  if (q.kind === "briefcase") return <Briefcase q={q} value={value} onChange={onChange} />;
  if (q.kind === "tabs") return <Topics q={q} value={value} onChange={onChange} onDeal={onDeal} />;
  if (q.kind === "battery") return <BatteryInput value={value} onChange={onChange} />;
  if (q.kind === "plant") return <Plant q={q} value={value} onChange={onChange} />;
  if (q.kind === "coins") return <Coins q={q} value={value} onChange={onChange} onDeal={onDeal} />;
  if (q.kind === "flags") return <Flags q={q} value={value} onChange={onChange} onDeal={onDeal} />;
  if (q.kind === "phone") return <Phone q={q} value={value} onChange={onChange} onDeal={onDeal} />;
  if (q.kind === "free_text")
    return <textarea aria-label={q.prompt} rows={5} maxLength={MAX_TEXT} value={textOf(value)} onChange={(e) => onChange({ text: e.target.value })} className={`${control} py-3`} />;

  const one = q.kind === "pick_one";
  const options = one ? optionsOf(q, "pick_one").choices : ((q.options ?? []) as Option[]);
  const picked = pickedOf(value);
  const [, max] = limits(q);
  const toggle = (id: string) => onChange({ picked: one ? [id] : picked.includes(id) ? picked.filter((p) => p !== id) : [...picked, id] });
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
