"use client";

import { Guard, type Pose, useIdle } from "./guard";

const SIZES = {
  /** Next to the title on phones, above it on computers. */
  beside: { hot: "w-20 sm:w-28 lg:w-52", other: "w-28 sm:w-36 lg:w-72" },
  big: { hot: "mx-auto w-40 lg:mx-0 lg:w-60", other: "mx-auto w-64 lg:mx-0 lg:w-80" },
  row: { hot: "w-20 sm:w-28 lg:w-36", other: "w-28 sm:w-36 lg:w-52" },
};

/** The Guard keeps people company on every screen: he hops when he has something new to say, and goes cold when they leave. */
export function Companion({ pose, says, size }: { pose: Pose; says?: string; size: keyof typeof SIZES }) {
  const cold = useIdle() && pose === "hot";
  const line = cold ? "Still there? Your coffee's getting cold." : says;
  return (
    <div className="shrink-0 lg:flex lg:items-start lg:gap-3">
      <div key={says} className={says ? "guard-hop" : undefined}>
        <Guard pose={pose} cold={cold} className={SIZES[size][pose === "hot" ? "hot" : "other"]} />
      </div>
      {line && size !== "row" && (
        <p aria-live="polite" className="relative mt-6 hidden max-w-44 rounded-xl bg-espresso px-4 py-3 leading-snug font-bold text-white before:absolute before:top-5 before:-left-1.5 before:size-4 before:rotate-45 before:bg-espresso lg:block">{line}</p>
      )}
    </div>
  );
}
