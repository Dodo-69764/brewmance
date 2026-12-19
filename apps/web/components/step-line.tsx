"use client";

import { CupStop, Guard, useIdle } from "./guard";

const STOPS = ["Basics", "Photos", "Selfie", "Questions"];

/** Sign-up progress as a train line. The Guard stands at the current stop, and coffee is the last one. */
export function StepLine({ step }: { step: number }) {
  const cold = useIdle();
  const at = (i: number) => `${i * 25}%`;
  return (
    <div className="mt-2">
      <p className="sr-only">Step {step} of 4: {STOPS[step - 1]}</p>
      <div className="relative mr-9 ml-5 h-24" aria-hidden>
        <div className="absolute inset-x-0 top-[4.25rem] h-2 rounded-full bg-mist" />
        <div className="absolute top-[4.25rem] left-0 h-2 rounded-full bg-signal" style={{ width: at(step - 1) }} />
        {STOPS.map((name, i) => {
          const n = i + 1;
          return (
            <div key={name} className="absolute top-[4.5rem] -translate-x-1/2 -translate-y-1/2" style={{ left: at(i) }}>
              <div className={`rounded-full ${n < step ? "size-4 bg-signal" : n === step ? "size-6 border-[5px] border-espresso bg-foam" : "size-4 border-[3px] border-steel bg-foam"}`} />
            </div>
          );
        })}
        <CupStop className="absolute top-[4.5rem] left-full size-8 -translate-x-1/2 -translate-y-1/2" />
        <div className="absolute bottom-[2.1rem] -translate-x-1/2" style={{ left: at(step - 1) }}><Guard cold={cold} className="w-12" /></div>
      </div>
    </div>
  );
}
