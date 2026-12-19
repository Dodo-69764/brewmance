"use client";

import { useRef, useState } from "react";
import type { Flag } from "@/lib/answers";
import { Guard } from "./guard";

const REST = -32;
const UP = 64;
/** Lifting an arm past this angle counts as raising the flag. */
const CHOSEN = 24;
const INK = "var(--color-espresso)";

/** One arm, drawn pointing left from its shoulder. The other arm is the same drawing, mirrored. */
function Arm({ flag, angle, moving, ...events }: { flag: Flag; angle: number; moving: boolean } & React.SVGProps<SVGGElement>) {
  const smooth = { transition: moving ? "none" : "transform 0.35s cubic-bezier(0.16, 1, 0.3, 1)" };
  return (
    <g {...events} className="conductor-arm" style={{ ...smooth, transform: `rotate(${angle}deg)` }}>
      {/* A wide see-through strip, so the arm is easy to grab. */}
      <path d="M0 0H-150" stroke="transparent" strokeWidth={74} />
      <path d="M0 0H-74" strokeWidth={9} fill="none" />
      <g transform="translate(-78 0)">
        <g style={{ ...smooth, transform: `rotate(${-angle * 0.85}deg)` }}>
          <path d="M0 16V-92" strokeWidth={6} />
          <path className="conductor-flag" d="M-2-91C-18-101-34-83-62-93v46c28 9 42-9 60 2Z" fill={flag === "red" ? "var(--color-signal)" : "var(--color-green)"} />
          <circle r={10} fill="#fff" />
        </g>
      </g>
    </g>
  );
}

/** The Guard on the platform with a flag in each hand. Lift an arm, or click it, to give the signal. */
export function Conductor({ raised, onRaise, className }: { raised: Flag | null; onRaise: (flag: Flag) => void; className?: string }) {
  const [lift, setLift] = useState<{ flag: Flag; angle: number } | null>(null);
  const from = useRef<{ x: number; y: number } | null>(null);
  const arms = useRef<SVGGElement>(null);

  const angleAt = (flag: Flag, e: React.PointerEvent) => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(arms.current!.getScreenCTM()!.inverse());
    const out = flag === "red" ? 58 - p.x : p.x - 174;
    // Straight up is 90. Past the top of his head it stays up instead of swinging round.
    const angle = (Math.atan2(186 - p.y, Math.max(out, 1)) * 180) / Math.PI;
    return Math.min(UP + 8, Math.max(REST - 8, angle));
  };
  const events = (flag: Flag) => ({
    onPointerDown: (e: React.PointerEvent<SVGGElement>) => {
      if (raised || e.button !== 0) return;
      from.current = { x: e.clientX, y: e.clientY };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: React.PointerEvent<SVGGElement>) => {
      if (!from.current || (!lift && Math.hypot(e.clientX - from.current.x, e.clientY - from.current.y) < 5)) return;
      setLift({ flag, angle: angleAt(flag, e) });
    },
    onPointerUp: () => {
      if (!from.current) return;
      from.current = null;
      if (!lift || lift.angle > CHOSEN) onRaise(flag); // a plain click raises it too
      setLift(null);
    },
    onPointerCancel: () => { from.current = null; setLift(null); },
  });
  const arm = (flag: Flag) => (
    <Arm flag={flag} angle={raised === flag ? UP : lift?.flag === flag ? lift.angle : REST} moving={lift?.flag === flag} {...events(flag)} />
  );
  return (
    <Guard
      pose="conductor"
      className={className}
      front={
        <g ref={arms} stroke={INK} strokeLinecap="round" strokeLinejoin="round">
          <g transform="translate(58 186)">{arm("red")}</g>
          <g transform="translate(174 186) scale(-1 1)">{arm("green")}</g>
        </g>
      }
    />
  );
}
