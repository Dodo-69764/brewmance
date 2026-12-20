"use client";

import { useState } from "react";
import { MAX_TOPIC, optionsOf, type Question, textOf } from "@/lib/answers";
import type { Json } from "@/lib/supabase/types";
import { Heart } from "./guard";
import { control } from "./ui";

const INK = "var(--color-espresso)";
const RED = "var(--color-signal)";

/** A drawing for each topic, in the same thick lines as the briefcase items. */
const ICONS: Record<string, React.ReactNode> = {
  movies: (
    <>
      <path d="M6 21h36v21H6Z" fill="#fff" />
      <path d="M5 13l34-7 2 9-34 7Z" fill={INK} />
      <path d="M14 11l4 8M24 9l4 8M33 7l4 7" stroke="#fff" strokeWidth={3} />
      <path d="M19 27l10 5-10 5Z" fill={RED} stroke="none" />
    </>
  ),
  political: (
    <>
      <path d="M8 19h8l18-9v28l-18-9H8Z" fill="#fff" />
      <path d="M14 29l3 10h5l-2-10" fill="var(--color-brew)" />
      <path d="M40 18q5 6 0 12M44 13q8 11 0 22" fill="none" />
    </>
  ),
  hot_topic: (
    <>
      <path d="M24 45c-9 0-14-6-14-13 0-8 7-11 8-20 5 3 7 8 7 12 2-2 3-4 3-7 6 4 10 10 10 16 0 7-5 12-14 12Z" fill={RED} />
      <path d="M24 45c-4 0-6-3-6-6 0-4 4-5 5-10 3 2 6 6 6 10 0 3-2 6-5 6Z" fill="#ffd27a" />
    </>
  ),
};

/** The three topics, one open at a time so it never feels like a form. Any of them can be filled, and one is enough. */
export function Topics({ q, value, onChange, onDeal }: { q: Question; value?: Json; onChange: (v: Json) => void; onDeal: (tab: string) => void }) {
  const tabs = optionsOf(q, "tabs");
  const [open, setOpen] = useState<string | null>(() => (tabs.find((t) => !textOf(value, t.id).trim()) ?? tabs[0]).id);
  const filled = tabs.filter((t) => textOf(value, t.id).trim()).length;
  const write = (id: string, text: string) => onChange({ ...(value as Record<string, Json>), [id]: text.slice(0, MAX_TOPIC) });
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-xl border-2 border-dashed border-brew-dark bg-peach/50 px-4 py-3">
        <svg viewBox="-12 -12 24 24" className="mt-0.5 size-7 shrink-0" aria-hidden><Heart at="scale(1.4)" /></svg>
        <p><strong className="text-espresso">Psst, this one&apos;s for your match.</strong> We&apos;ll retell it in our own words, like a trailer, never the whole script. Fill one, or all three.</p>
      </div>
      <ul className="space-y-3">
        {tabs.map((t) => {
          const text = textOf(value, t.id);
          const done = !!text.trim();
          const isOpen = open === t.id;
          return (
            <li key={t.id} className={`topic rounded-2xl border-2 transition-colors ${isOpen ? "border-green bg-foam" : done ? "border-green bg-mint/40" : "border-mist bg-foam"}`}>
              <button type="button" aria-expanded={isOpen} aria-controls={`topic-${t.id}`} onClick={() => setOpen(isOpen ? null : t.id)} className="flex min-h-16 w-full items-center gap-3 rounded-2xl px-4 py-2 text-left">
                <svg viewBox="0 0 48 48" className="size-10 shrink-0 overflow-visible" stroke={INK} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden>{ICONS[t.id]}</svg>
                <span className="min-w-0 flex-1">
                  <span className="block text-lg font-extrabold text-espresso">{t.label}</span>
                  {!isOpen && <span className="line-clamp-2 block text-sm text-mocha">{done ? `“${text.trim()}”` : t.hint}</span>}
                </span>
                <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-sm font-bold ${done ? "bg-green text-white" : "bg-mist text-mocha"}`}>{done ? "✓ Done" : "Optional"}</span>
              </button>
              {isOpen && (
                <div id={`topic-${t.id}`} className="px-4 pb-4">
                  <label className="block">
                    <span className="text-lg font-bold text-espresso">{t.hint}</span>
                    <textarea rows={3} maxLength={MAX_TOPIC} value={text} placeholder="A sentence or two is plenty." onChange={(e) => write(t.id, e.target.value)} className={`${control} mt-2 py-3 font-normal`} />
                  </label>
                  <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4">
                    {done ? (
                      <button type="button" onClick={() => write(t.id, "")} className="min-h-11 font-bold text-signal underline-offset-4 hover:underline">Clear</button>
                    ) : (
                      <button type="button" onClick={() => onDeal(t.id)} className="min-h-11 font-bold text-signal underline-offset-4 hover:underline">Ask me something else</button>
                    )}
                    <span className={`text-sm tabular-nums ${text.length > MAX_TOPIC - 30 ? "font-bold text-signal" : "text-mocha"}`}>{text.length} / {MAX_TOPIC}</span>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <p role="status" className="text-mocha">
        {filled ? `${filled} of ${tabs.length} filled. ${filled < tabs.length ? "That's plenty, more is a bonus." : "Overachiever. We love it."}` : "Fill at least one to carry on."}
      </p>
    </div>
  );
}
