"use client";

import { useSyncExternalStore } from "react";
import { draw } from "@/lib/deal";
import { FACTS } from "@/lib/facts";

/** A ragged outline that looks the same on every render. `inset` is how far it sits inside the scrap, in pixels. */
function ragged(seed: number, inset: number) {
  let n = seed;
  const bite = () => inset + ((n = (n * 73 + 41) % 101) / 101) * 5;
  const steps = (count: number) => Array.from({ length: count }, (_, i) => ((i + 0.5) / count) * 100);
  const far = () => `calc(100% - ${bite().toFixed(1)}px)`;
  const near = () => `${bite().toFixed(1)}px`;
  return `polygon(${[
    ...steps(26).map((x) => `${x.toFixed(1)}% ${near()}`),
    ...steps(9).map((y) => `${far()} ${y.toFixed(1)}%`),
    ...steps(26).reverse().map((x) => `${x.toFixed(1)}% ${far()}`),
    ...steps(9).reverse().map((y) => `${near()} ${y.toFixed(1)}%`),
  ].join(",")})`;
}
const BURNT = ragged(17, 0);
const PAPER = ragged(17, 2.5);

/** One random fact for each screen title, kept until the page reloads. Facts this browser has shown come back last. */
const picked = new Map<string, string>();
const pick = (screen: string) => {
  if (!picked.has(screen)) picked.set(screen, draw("facts", Object.keys(FACTS), 1)[0]);
  return picked.get(screen)!;
};
const never = () => () => {};

/** A quiet scrap of coffee-stained paper with a fact on it. It never moves, so it doesn't compete with the form. */
export function DidYouKnow({ screen, className }: { screen: string; className?: string }) {
  const fact = useSyncExternalStore(never, () => pick(screen), () => null);
  if (!fact) return null;
  return (
    <aside className={`scrap relative isolate max-w-sm px-6 py-5 text-left text-sm leading-relaxed text-espresso ${className ?? ""}`}>
      <span aria-hidden className="absolute inset-0 -z-20 bg-brew-dark/60" style={{ clipPath: BURNT }} />
      <span aria-hidden className="scrap-paper absolute inset-0 -z-10" style={{ clipPath: PAPER }} />
      <p className="font-bold">Did you know?</p>
      <p>{FACTS[fact]}</p>
    </aside>
  );
}
