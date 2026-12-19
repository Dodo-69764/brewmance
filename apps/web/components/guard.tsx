"use client";

import { useEffect, useState } from "react";

/** True after `ms` without any input. Any movement, tap, key or scroll resets it. */
export function useIdle(ms = 15_000) {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    let timer = setTimeout(() => setIdle(true), ms);
    const wake = () => {
      clearTimeout(timer);
      timer = setTimeout(() => setIdle(true), ms);
      setIdle(false);
    };
    const events = ["pointerdown", "pointermove", "keydown", "scroll"] as const;
    events.forEach((e) => window.addEventListener(e, wake, { passive: true }));
    return () => {
      clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, wake));
    };
  }, [ms]);
  return idle;
}

const HEART = "M0 9C-14-1-9-12-3.5-10-1-9.5 0-7 0-6 0-7 1-9.5 3.5-10 9-12 14-1 0 9Z";
const HANDLE = "M176 132h10a25 25 0 0 1 0 50h-14";
const ROAST = "var(--color-espresso)";
const RED = "var(--color-signal)";
const GREEN = "var(--color-green)";
const COFFEE = "var(--color-brew-dark)";

export const Heart = ({ at, fill = RED, outlined }: { at: string; fill?: string; outlined?: boolean }) => (
  <path d={HEART} transform={at} fill={fill} stroke={outlined ? ROAST : "none"} strokeWidth={2.6} />
);

const Wing = () => (
  <>
    <path d="M62 170C34 176 10 162 4 136c8 4 15 5 21 3C12 128 7 112 11 94c14 18 32 25 51 27Z" fill="#fff" />
    <path d="M26 139c10 5 20 6 30 5" fill="none" />
  </>
);

export const Steam = ({ at }: { at?: string }) => (
  <g transform={at}>
    <path className="guard-steam" fill="none" stroke="var(--color-brew)" strokeWidth={7} d="M146 96c-10-8 9-15 0-25-26-15-20-36-7-32 5 2 7 7 7 10 0-3 2-8 7-10 13-4 19 17-7 32" />
  </g>
);

const Eyes = () => (
  <g fill={ROAST} stroke="none">
    <ellipse cx={-22} rx={6} ry={8.5} />
    <ellipse cx={22} rx={6} ry={8.5} />
    <circle cx={-20} cy={-3} r={2.4} fill="#fff" />
    <circle cx={24} cy={-3} r={2.4} fill="#fff" />
  </g>
);

const Cheeks = () => (
  <g fill={RED} opacity={0.35} stroke="none">
    <ellipse cx={-38} cy={13} rx={8} ry={5.5} />
    <ellipse cx={38} cy={13} rx={8} ry={5.5} />
  </g>
);

/** What each pose changes: the face, what's behind him, and what he's holding. */
const POSES = {
  /** Everyday. The only pose that goes cold. */
  hot: {
    face: <><g className="guard-eyes"><Eyes /></g><path d="M-12 13q12 14 24 0" fill="none" /><Cheeks /></>,
  },
  /** On the platform with a flag in each hand. components/conductor.tsx draws his arms. */
  conductor: {
    face: <><g className="guard-eyes"><Eyes /></g><path d="M-8 14q8 7 16 0" fill="none" /><Cheeks /></>,
  },
  /** Something is on its way: loading, or Gemma reading the answers. */
  brewing: {
    face: <><path d="M-30 1q8 7 16 0M14 1q8 7 16 0M-8 15q8 8 16 0" fill="none" /><Cheeks /></>,
    back: <Steam at="translate(106 50) scale(.5)" />,
    front: (
      <>
        <path d="M58 186q-18 6-18 18" fill="none" strokeWidth={8} />
        <circle cx={36} cy={218} r={17} fill="#fff" />
        <path d="M36 199v-5M36 218l6 4" />
        <path className="guard-hand" d="M36 218v-9" stroke={RED} strokeWidth={5} />
      </>
    ),
  },
  /** Busy with the questions. */
  typing: {
    face: <><g transform="translate(0 -2)"><Eyes /></g><path d="M-31-20q8-5 16-1M15-21q8-4 16 1M-6 13q6 5 12 0" fill="none" /><Cheeks /></>,
    back: (
      <g fill="none" strokeWidth={8}>
        <g transform="translate(-34 40)"><path className="guard-ask" stroke={RED} d="M0 8q0-14 14-14t14 13q0 9-14 14v7M14 43v1" /></g>
        <g transform="translate(236 62) rotate(12) scale(.8)"><path className="guard-ask" stroke={GREEN} d="M0 8q0-14 14-14t14 13q0 9-14 14v7M14 43v1" /></g>
      </g>
    ),
    front: (
      <>
        <path d="M58 182Q34 196 42 226M174 182Q198 196 190 226" fill="none" strokeWidth={8} />
        <path d="M66 192h100q6 0 6 6v42H60v-42q0-6 6-6Z" fill="var(--color-steel)" />
        <Heart at="translate(116 219) scale(1.2)" fill="#fff" />
        <path d="M30 244h172" strokeWidth={11} />
        <g fill="#fff"><circle className="guard-tap" cx={42} cy={232} r={9} /><circle className="guard-tap" cx={190} cy={232} r={9} /></g>
      </>
    ),
  },
  /** Enjoying a coffee. */
  drinking: {
    face: <><path d="M-31-2q9-10 18 0M13-2q9-10 18 0" fill="none" /><Cheeks /></>,
    front: (
      <g className="guard-sip">
        <path d="M58 188Q66 214 98 204M174 188Q166 214 134 204" fill="none" strokeWidth={8} />
        <path d="M138 190h6a9 9 0 0 1 0 18h-8" fill="none" strokeWidth={6} />
        <path d="M92 184h48v18a16 16 0 0 1-16 16h-16a16 16 0 0 1-16-16Z" fill={RED} />
        <ellipse cx={116} cy={184} rx={24} ry={6} fill={COFFEE} />
        <Heart at="translate(116 205) scale(.9)" fill="#fff" />
      </g>
    ),
  },
  /** Cupid at work: a match has been found. */
  match: {
    face: (
      <>
        <path d="M-31 2q9-11 18 0M13 2q9-11 18 0" fill="none" />
        <path d="M-14 11h28q-2 18-14 18t-14-18Z" fill={ROAST} />
        <path d="M-6 24q6-6 12 0" fill={RED} stroke="none" />
        <Cheeks />
      </>
    ),
    back: (
      <g className="guard-hearts">
        <Heart at="translate(206 42) rotate(14) scale(1.5)" />
        <Heart at="translate(240 64) rotate(24)" fill={GREEN} />
        <Heart at="translate(180 14) rotate(-10)" fill="var(--color-brew)" />
      </g>
    ),
    front: (
      <>
        <path d="M60 182Q34 196 4 186" fill="none" strokeWidth={8} />
        <path d="M14 134Q-40 186 14 238" fill="none" stroke={COFFEE} strokeWidth={9} />
        <path d="M14 134L30 186 14 238" fill="none" strokeWidth={3} />
        <path d="M30 186H-44" strokeWidth={5} />
        <Heart at="translate(-54 186) rotate(90) scale(1.9)" outlined />
        <path d="M30 186l9-8M30 186l9 8" stroke={GREEN} strokeWidth={5} />
      </>
    ),
  },
  /** Something went wrong: spilled coffee and a red flag. */
  sorry: {
    face: <><g transform="translate(0 3)"><Eyes /></g><path d="M-33-12l13-7M33-12l-13-7M-10 24q10-10 20 0" fill="none" /></>,
    back: <path d="M168 246c0-12 22-9 32-9 20 0 36 2 36 9 0 5-12 6-34 6s-34 0-34-6Z" fill={COFFEE} stroke="none" />,
    front: (
      <>
        <path d="M162 108c4 14 4 24 2 34-1 7 10 7 9 0-1-10 1-20 3-32Z" fill={COFFEE} stroke="none" />
        <path d="M58 190Q36 190 28 176" fill="none" strokeWidth={8} />
        <path d="M28 214V128" />
        <path d="M28 130C10 122 2 138-18 130v34c20 8 28-8 46 0Z" fill={RED} />
      </>
    ),
  },
  /** Nothing here yet: he's out looking with his lantern. */
  looking: {
    face: (
      <>
        <g fill="#fff" strokeWidth={5}><circle cx={-22} r={11} /><circle cx={22} r={11} /></g>
        <g className="guard-look" fill={ROAST} stroke="none"><circle cx={-22} r={5} /><circle cx={22} r={5} /></g>
        <path d="M-7 20h12" fill="none" />
      </>
    ),
    front: (
      <>
        <path d="M58 186Q36 190 22 166" fill="none" strokeWidth={8} />
        <path d="M8 166a14 14 0 0 1 28 0" fill="none" strokeWidth={5} />
        <path d="M6 170h32l4 34H2Z" fill={GREEN} />
        <circle cx={22} cy={187} r={10} fill="#ffd27a" strokeWidth={4} />
        <path d="M0 206h44" strokeWidth={7} />
      </>
    ),
  },
} satisfies Record<string, { face: React.ReactNode; back?: React.ReactNode; front?: React.ReactNode }>;
export type Pose = keyof typeof POSES;

/**
 * The Guard: Brewmance's mascot, a coffee cup with a conductor's cap and cupid's wings.
 * Decorative, so hidden from screen readers. The app icon (app/icon.svg) is a still copy.
 */
export function Guard({ pose = "hot", cold = false, front: held, className }: { pose?: Pose; cold?: boolean; /** Drawn over him instead of what the pose holds. */ front?: React.ReactNode; className?: string }) {
  const { face, back, front }: { face: React.ReactNode; back?: React.ReactNode; front?: React.ReactNode } = POSES[pose];
  const chilly = cold && pose === "hot";
  return (
    <svg viewBox={pose === "hot" || pose === "drinking" ? "0 4 232 244" : pose === "conductor" ? "-96 -4 424 258" : "-74 -8 380 264"} className={`guard guard-${pose} ${chilly ? "guard-cold" : ""} ${className ?? ""}`} aria-hidden>
      <g stroke={ROAST} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round">
        {pose === "match" && <ellipse cx={116} cy={250} rx={40} ry={4} fill="var(--color-mist)" stroke="none" />}
        <g className="guard-body">
          {back}
          <g className="guard-wing"><Wing /></g>
          <g transform="translate(232 -16) scale(-1 1)"><g className="guard-wing"><Wing /></g></g>
          {pose === "match" ? (
            <><path d="M90 222l-6 14M142 222l8 12" strokeWidth={9} /><path d="M74 238h12M146 237h12" strokeWidth={10} /></>
          ) : (
            <><path d="M86 222v14M146 222v14" strokeWidth={9} /><path d="M74 241h18M138 241h18" strokeWidth={10} /></>
          )}
          <path d={HANDLE} fill="none" strokeWidth={20} />
          <path d={HANDLE} fill="none" strokeWidth={8} className="guard-cup-line" />
          <path d="M54 112v74a36 36 0 0 0 36 36h52a36 36 0 0 0 36-36v-74Z" className="guard-cup" />
          <ellipse cx={116} cy={112} rx={62} ry={17} fill={GREEN} />
          <ellipse cx={116} cy={113} rx={48} ry={10} stroke="none" className="guard-coffee" />
          {pose !== "sorry" && <g className="guard-hot"><Steam /></g>}
          <g transform={pose === "sorry" ? "translate(88 98) rotate(-4) scale(.84)" : "translate(84 90) rotate(-14) scale(.78)"}>
            <path d="M-52-4C-66-34-40-46 0-46S66-34 52-4Z" fill={GREEN} />
            <path d="M-50-6H50v18Q0 40-50 12Z" fill={ROAST} />
            <circle cy={-14} r={14} fill="#fff" strokeWidth={5} />
            <Heart at="translate(0 -13) scale(.85)" />
          </g>
          <g className="guard-hot" transform="translate(116 164)">{face}</g>
          {held ?? front}
          {pose === "hot" && (
            <>
              <path className="guard-chill" transform="translate(116 164)" fill="none" d="M-31-8l13 8-13 8M31-8l-13 8 13 8M-14 22l7-6 7 6 7-6 7 6" />
              <path className="guard-chill" stroke="#4f86a8" strokeWidth={5} d="M150 48v26M139 54.500l22 13M139 67.500l22-13M184 42v22M175 47.500l18 11M175 58.500l18-11" />
            </>
          )}
        </g>
      </g>
    </svg>
  );
}

/** A cup seen from above: the stop where two lines meet. */
export const CupStop = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden>
    <circle cx={32} cy={32} r={29} fill="#fff" stroke="var(--color-espresso)" strokeWidth={5} />
    <circle cx={32} cy={32} r={20} fill={COFFEE} />
    <path d={HEART} transform="translate(32 34) scale(1.15)" fill="#fff" />
  </svg>
);
