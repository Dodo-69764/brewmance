import { CupStop } from "./guard";
import { Track, Train } from "./train";

export const STOPS = ["Basics", "About you", "Photos", "Selfie", "Questions"];
export type Step = (typeof STOPS)[number];
const RED = "var(--color-signal)";

/** Sign-up progress as a railway. Your train waits at the current stop, and coffee is the last one. */
export function StepLine({ step }: { step: string }) {
  const now = STOPS.indexOf(step);
  const at = (i: number) => `${(i / STOPS.length) * 100}%`;
  return (
    <div className="pt-2">
      <p className="sr-only">Step {now + 1} of {STOPS.length}: {step}</p>
      <div className="relative mr-5 ml-10 h-[5.5rem] sm:mr-8 sm:ml-14 sm:h-24" aria-hidden>
        <Track className="track-sm absolute top-9 -right-5 -left-10 text-steel/60 sm:top-10 sm:-right-8 sm:-left-14" />
        <Track className="track-sm absolute top-9 -left-10 text-signal sm:top-10 sm:-left-14" style={{ width: `calc(${at(now)} + 3.5rem)` }} />
        {STOPS.map((name, i) => (
          <div key={name} className="absolute top-16 -translate-x-1/2 text-center sm:top-[4.4rem]" style={{ left: at(i) }}>
            <span className={`block text-sm whitespace-nowrap ${i === now ? "font-extrabold text-espresso" : "font-medium text-mocha max-sm:hidden"}`}>{i < now && "✓ "}{name}</span>
          </div>
        ))}
        {STOPS.map((name, i) => i !== now && (
          <span key={name} className={`absolute top-[2.85rem] size-4 -translate-1/2 rounded-full border-[3px] border-espresso sm:top-[3.1rem] ${i < now ? "bg-signal" : "bg-foam"}`} style={{ left: at(i) }} />
        ))}
        <CupStop className="absolute top-[2.85rem] left-full size-9 -translate-1/2 sm:top-[3.1rem] sm:size-11" />
        <div className="step-train absolute bottom-[calc(100%-3rem)] w-20 -translate-x-1/2 sm:bottom-[calc(100%-3.25rem)] sm:w-28" style={{ left: at(now) }}><Train color={RED} /></div>
      </div>
    </div>
  );
}
