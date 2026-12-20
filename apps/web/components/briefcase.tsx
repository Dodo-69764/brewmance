"use client";

import { useRef, useState } from "react";
import { briefcaseOf, limits, packedItems, type Question, SCENES, scenesFor, spotsOf } from "@/lib/answers";
import type { Json } from "@/lib/supabase/types";
import { ItemIcon } from "./item-icon";

type Props = { q: Question; value?: Json; onChange: (v: Json) => void };
type Spot = [number, number];
type Drag = { id: string; x: number; y: number; moved: boolean; packed: boolean };
/** Where things land when they're clicked in. They go to whichever of these has the most room around it. */
const PLACES: Spot[] = [18, 39, 61, 82].flatMap((x, i): Spot[] => [[x, i % 2 ? 32 : 26], [x, i % 2 ? 76 : 70]]).concat([[50, 50], [29, 50], [71, 50]]);
const tiltOf = (id: string) => ([...id].reduce((n, c) => n + c.charCodeAt(0), 0) % 33) - 16;
const inside = (n: number, edge: number) => Math.round(Math.min(100 - edge, Math.max(edge, n)) * 10) / 10;

/** A real case: drag things in, put them anywhere, move them about, or drag them out. Clicking works for everything too. */
export function Briefcase({ q, value, onChange }: Props) {
  const items = packedItems(value);
  const spots = spotsOf(value);
  const { items: options } = briefcaseOf(q);
  const [min, max] = limits(q);
  const full = items.length >= max;
  const bed = useRef<HTMLDivElement>(null);
  const ghost = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const skipClick = useRef(false);
  const [held, setHeld] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const shown = scenesFor(q, value).length;
  const labelOf = (id: string) => options.find((o) => o.id === id)?.label ?? id;
  const spotOf = (id: string): Spot => spots[id] ?? [50, 50];

  const save = (nextItems: string[], nextSpots: Record<string, Spot>) =>
    onChange({ items: nextItems, spots: Object.fromEntries(nextItems.map((id) => [id, nextSpots[id] ?? [50, 50]])), scenes: (value as { scenes?: Record<string, Json> } | undefined)?.scenes ?? {} });
  const takeOut = (id: string) => save(items.filter((i) => i !== id), spots);
  const putAt = (id: string, at: Spot) => save([...items.filter((i) => i !== id), id], { ...spots, [id]: [inside(at[0], 7), inside(at[1], 14)] });
  const putIn = (id: string) => {
    const room = ([x, y]: Spot) => Math.min(...items.map((i) => Math.hypot(spotOf(i)[0] - x, (spotOf(i)[1] - y) * 0.6)), 999);
    putAt(id, PLACES.reduce((best, at) => (room(at) > room(best) + 0.5 ? at : best)));
  };
  /** Where the pointer is in the case, or null outside it. */
  const spotAt = (x: number, y: number): Spot | null => {
    const box = bed.current!.getBoundingClientRect();
    return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom ? [((x - box.left) / box.width) * 100, ((y - box.top) / box.height) * 100] : null;
  };
  const stop = () => { drag.current = null; setHeld(null); setOver(false); };
  /** Pointer events rather than HTML drag and drop, so it works the same with a finger. */
  const handle = (id: string, packed: boolean) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      skipClick.current = false;
      // On a phone, sliding a finger over the things below has to scroll the page.
      if (e.button !== 0 || (!packed && (full || e.pointerType === "touch"))) return;
      drag.current = { id, x: e.clientX, y: e.clientY, moved: false, packed };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: React.PointerEvent<HTMLButtonElement>) => {
      const d = drag.current;
      if (!d) return;
      if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
      if (!d.moved) { d.moved = true; setHeld(id); }
      if (ghost.current) ghost.current.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
      setOver(!!spotAt(e.clientX, e.clientY));
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      const d = drag.current;
      stop();
      if (!d?.moved) return;
      skipClick.current = true;
      const at = spotAt(e.clientX, e.clientY);
      if (at) putAt(id, at);
      else if (packed) takeOut(id);
    },
    onPointerCancel: stop,
  });
  const nudge = (id: string) => (e: React.KeyboardEvent) => {
    const [dx, dy] = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[e.key] ?? [];
    if (dx === undefined || dy === undefined) return;
    e.preventDefault();
    const [x, y] = spotOf(id);
    save(items, { ...spots, [id]: [inside(x + dx, 7), inside(y + dy, 14)] });
  };

  return (
    <>
      <div className="case">
        <div aria-hidden className="case-lid">
          <div className="case-lining case-lid-lining">
            <div className="case-strap"><i /><i /></div>
            <div className="case-ticket"><b>One way</b><span>Destination: you&apos;ll see</span></div>
          </div>
        </div>
        <div aria-hidden className="case-hinges"><i /><i /></div>
        <div className={`case-base ${over && held ? "is-over" : ""}`}>
          <div ref={bed} role="group" aria-label="In your briefcase" className="case-lining case-bed">
            {!items.length && <p className="absolute inset-0 grid place-items-center px-8 text-center text-lg font-bold text-espresso/60">Drag things in, anywhere you like. Or just click them.</p>}
            {items.map((id) => (
              <button key={id} type="button" aria-label={`Take out ${labelOf(id)}`} title={`${labelOf(id)}: drag it around, click to take it out`}
                {...handle(id, true)} onKeyDown={nudge(id)} onClick={() => { if (!skipClick.current) takeOut(id); }}
                className={`case-item ${held === id ? "opacity-0" : ""}`} style={{ left: `${spotOf(id)[0]}%`, top: `${spotOf(id)[1]}%`, rotate: `${tiltOf(id)}deg` }}>
                <span className="item-in block"><ItemIcon id={id} className="size-14 sm:size-[4.25rem]" /></span>
              </button>
            ))}
          </div>
        </div>
        <div aria-hidden className="case-front"><i className="case-latch" /><i className="case-handle" /><i className="case-latch" /></div>
      </div>
      <p role="status" className="text-mocha">
        {items.length < min
          ? `${items.length} packed. Add at least ${min - items.length} more.`
          : `${items.length} of ${max} packed. You'll play ${shown} scenes with them${shown < SCENES ? ". Pack more to unlock more." : "."}`}
      </p>
      <div role="group" aria-label={q.prompt} className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-7 lg:gap-1.5">
        {options.map((o) => {
          const on = items.includes(o.id);
          return (
            <button key={o.id} type="button" aria-pressed={on} disabled={!on && full} {...(on ? {} : handle(o.id, false))}
              onClick={() => { if (!skipClick.current) { if (on) takeOut(o.id); else putIn(o.id); } skipClick.current = false; }}
              className={`item flex min-h-24 lg:min-h-[4.75rem] lg:gap-1 lg:px-0.5 lg:py-1 lg:text-xs flex-col items-center justify-center gap-1.5 rounded-xl border-2 px-1.5 py-2 text-center text-sm leading-tight font-semibold transition-colors select-none disabled:opacity-40 ${on ? "border-green bg-mint text-green" : "cursor-grab border-mist bg-foam text-ink hover:border-steel"}`}>
              <ItemIcon id={o.id} className="item-icon size-11 lg:size-9" />
              {o.label}
            </button>
          );
        })}
      </div>
      <div ref={ghost} aria-hidden className={`pointer-events-none fixed top-0 left-0 z-50 ${held ? "" : "invisible"}`}>
        {held && <ItemIcon id={held} className="size-20 -translate-1/2 -rotate-6" />}
      </div>
    </>
  );
}
