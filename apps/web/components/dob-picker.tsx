"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ageFromDob } from "@/lib/basics";
import { control } from "./ui";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();

type View = "year" | "month" | "day";

/**
 * Date of birth in three taps: a year (grouped by decade), a month, then a day.
 * Posts claimed_dob as YYYY-MM-DD through a hidden input, so the form reads it like before.
 */
export function DobPicker({ name, defaultValue, error, hint }: { name: string; defaultValue?: string; error?: string; hint?: string }) {
  // Read the clock only when the calendar opens: never during prerender.
  const [thisYear, setThisYear] = useState(0);
  const newest = thisYear - 18; // the youngest year that can be 18 by the end of it
  const oldest = thisYear - 99;
  const [value, setValue] = useState(defaultValue ?? "");
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View>("year");
  const start = value ? value.split("-").map(Number) : null;
  const [year, setYear] = useState<number | null>(start ? start[0] : null);
  const [month, setMonth] = useState<number | null>(start ? start[1] - 1 : null);
  const [decade, setDecade] = useState(start ? Math.floor(start[0] / 10) * 10 : 0);
  const box = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const show = () => {
    const now = new Date().getFullYear();
    setThisYear(now);
    if (!decade) setDecade(Math.floor((now - 30) / 10) * 10); // most people signing up were born around then
    setView(year === null ? "year" : month === null ? "month" : "day");
    setOpen(true);
  };
  const pickYear = (y: number) => {
    setYear(y);
    setView("month");
  };
  const pickMonth = (m: number) => {
    setMonth(m);
    setView("day");
  };
  const pickDay = (d: number) => {
    setValue(iso(year!, month!, d));
    setOpen(false);
  };

  const label = value
    ? `${Number(value.slice(8))} ${MONTHS[Number(value.slice(5, 7)) - 1]} ${value.slice(0, 4)}`
    : "Choose your date of birth";
  const age = value ? ageFromDob(value) : null;
  const decades = !thisYear ? [] : Array.from({ length: Math.floor(newest / 10) - Math.floor(oldest / 10) + 1 }, (_, i) => Math.floor(newest / 10) * 10 - i * 10);
  const years = Array.from({ length: 10 }, (_, i) => decade + i).filter((y) => y >= oldest && y <= newest);
  const chip = (on: boolean) =>
    `min-h-10 rounded-lg text-sm font-bold transition-colors ${on ? "bg-signal text-white" : "bg-milk text-espresso hover:bg-mist"}`;
  const crumb = "rounded-md px-2 py-1 font-bold text-espresso hover:bg-mist/70";

  return (
    <div ref={box} className="relative space-y-1.5">
      <span id={`${id}-l`} className="block text-sm font-medium text-espresso">Date of birth</span>
      <input type="hidden" name={name} value={value} />
      <button
        type="button"
        aria-labelledby={`${id}-l ${id}-v`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => (open ? setOpen(false) : show())}
        className={`${control} flex items-center justify-between gap-3 text-left`}
      >
        <span id={`${id}-v`} className={value ? "text-ink" : "text-mocha/70"}>{label}</span>
        <span className="flex items-center gap-2">
          {age !== null && <span className="rounded-full bg-mint px-2.5 py-0.5 text-xs font-bold text-green">{age} years old</span>}
          <svg viewBox="0 0 20 20" className="size-5 text-mocha" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
            <rect x="3" y="4.5" width="14" height="12.5" rx="2" /><path d="M3 8.5h14M7 2.5v4M13 2.5v4" strokeLinecap="round" />
          </svg>
        </span>
      </button>
      {hint && <span className="block text-sm text-mocha">{hint}</span>}
      {error && <span className="block text-sm text-signal">{error}</span>}

      {open && (
        <div role="dialog" aria-label="Choose your date of birth" className="absolute left-0 right-0 top-[4.6rem] z-30 rounded-xl border border-espresso/15 bg-foam p-4 shadow-[0_18px_40px_-12px_rgba(43,23,16,0.35)] sm:right-auto sm:w-[22rem]">
          <div className="mb-3 flex items-center gap-1 text-sm">
            <button type="button" className={crumb} onClick={() => setView("year")}>{year ?? "Year"}</button>
            <span className="text-steel">›</span>
            <button type="button" className={crumb} disabled={year === null} onClick={() => setView("month")}>{month === null ? "Month" : MONTHS[month]}</button>
            <span className="text-steel">›</span>
            <span className="px-2 py-1 text-mocha">Day</span>
          </div>

          {view === "year" && (
            <div className="space-y-3">
              <div className="grid grid-cols-5 gap-1.5">
                {decades.map((d) => (
                  <button key={d} type="button" onClick={() => setDecade(d)} className={`${chip(d === decade)} min-h-9 text-xs`}>{d}s</button>
                ))}
              </div>
              <div className="grid grid-cols-5 gap-1.5 border-t border-mist pt-3">
                {years.map((y) => (
                  <button key={y} type="button" onClick={() => pickYear(y)} className={chip(y === year)}>{y}</button>
                ))}
              </div>
              <p className="text-xs text-mocha">Pick the decade, then your year. You must be 18 or over.</p>
            </div>
          )}

          {view === "month" && year !== null && (
            <div className="grid grid-cols-3 gap-1.5">
              {MONTHS.map((m, i) => (
                <button key={m} type="button" onClick={() => pickMonth(i)} className={chip(i === month)}>{m.slice(0, 3)}</button>
              ))}
            </div>
          )}

          {view === "day" && year !== null && month !== null && (
            <div>
              <div className="mb-1 grid grid-cols-7 text-center text-xs font-bold text-steel">
                {DAYS.map((d) => <span key={d}>{d}</span>)}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {Array.from({ length: (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7 }, (_, i) => <span key={`b${i}`} />)}
                {Array.from({ length: daysIn(year, month) }, (_, i) => i + 1).map((d) => {
                  const day = iso(year, month, d);
                  const young = ageFromDob(day) < 18;
                  return (
                    <button key={d} type="button" disabled={young} onClick={() => pickDay(d)}
                      className={`${chip(day === value)} min-h-9 disabled:cursor-not-allowed disabled:opacity-30`}>{d}</button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
