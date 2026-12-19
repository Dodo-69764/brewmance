import { batteryOf, DRAIN } from "@/lib/answers";
import type { Json } from "@/lib/supabase/types";

const SIZES: [number, string][] = [
  [20, "Tiny: one good conversation is plenty"], [45, "Small: a quiet evening with a few people"],
  [70, "Medium: a party, then a day off"], [90, "Big: bring everyone"], [100, "Endless: the party is wherever I am"],
];
/** How much of the charge is fading away, and how many seconds a drop of it takes to run out. */
const FADE = [0.12, 0.3, 0.5, 0.75, 1];
const SECONDS = [9, 6, 4, 2.4, 1.2];
const WAVE = "M0 14Q25 0 50 14T100 14T150 14T200 14V0H0Z";

/** Solid colour is how much charge there is. The faded part on top is how fast it goes. */
export function BatteryInput({ value, onChange }: { value?: Json; onChange: (v: Json) => void }) {
  const { capacity, drain } = batteryOf(value);
  const size = SIZES.find(([n]) => capacity <= n)![1];
  const level = Math.max(capacity, 5);
  const colour = capacity < 35 ? "var(--color-signal)" : capacity < 65 ? "var(--color-brew)" : "var(--color-green)";
  return (
    <div className="grid items-center gap-8 sm:grid-cols-[auto_minmax(0,1fr)] lg:gap-12">
      <div aria-hidden className="mx-auto">
        <div className="mx-auto h-5 w-20 rounded-t-lg bg-espresso" />
        <div className="rounded-[1.75rem] border-[8px] border-espresso bg-foam p-2">
          <div className="battery" style={{ "--charge": colour, "--speed": `${drain ? SECONDS[drain - 1] : 6}s` } as React.CSSProperties}>
            <div className="battery-liquid" style={{ transform: `translateY(${100 - level}%)` }}>
              <div className="battery-fade" style={{ transform: `scaleY(${drain ? (level / 100) * FADE[drain - 1] : 0})` }} />
              {drain && [12, 34, 56, 78].map((x, i) => <i key={`${x}-${drain}`} className="battery-drop" style={{ left: `${x}%`, animationDelay: `calc(var(--speed) * -${(i * 0.37) % 1})` }} />)}
              <svg viewBox="0 0 200 15" preserveAspectRatio="none" className="battery-wave"><path d={WAVE} fill="var(--color-foam)" /></svg>
            </div>
            <span className="battery-number">{capacity}%</span>
          </div>
        </div>
      </div>
      <div className="space-y-8">
        <label className="block">
          <span className="text-xl font-bold text-espresso">How big is it?</span>
          <input type="range" min={0} max={100} step={5} value={capacity} aria-valuetext={size}
            onChange={(e) => onChange({ capacity: Number(e.target.value), drain })} className="mt-2 h-11 w-full accent-green" />
          <span className="block min-h-12 text-mocha sm:min-h-6">{size}</span>
        </label>
        <div role="group" aria-labelledby="drain">
          <p id="drain" className="text-xl font-bold text-espresso">How fast does it drain around people?</p>
          <p className="mt-1 text-mocha">The more it fades, the faster it goes.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {DRAIN.map((d, i) => (
              <button key={d} type="button" aria-pressed={drain === i + 1} onClick={() => onChange({ capacity, drain: i + 1 })}
                className={`min-h-11 rounded-lg border px-4 text-base font-semibold transition-colors ${drain === i + 1 ? "border-green bg-green text-white" : "border-steel bg-foam text-ink hover:bg-mist/50"}`}>{d}</button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
