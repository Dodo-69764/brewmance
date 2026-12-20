/** Small silhouettes of a couple on different dates. `art` names come from question_bank. */
const INK = "#2b1710";

/** Seen from behind, sitting close together. Their heads lean in. */
const Sitting = ({ x = 80, y = 100, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} fill={INK}>
    <path d="M-28 0C-29-20-25-27-14-27S1-20 1 0Z" />
    <circle cx={-11} cy={-35} r={8} />
    <path d="M-1 0C-1-17 2-24 12-24S26-17 26 0Z" />
    <path d="M1-14C-1-40 3-42 9-42 18-42 20-34 19-12Z" />
  </g>
);

/** Standing hand in hand: trousers and a long kameez. */
const Standing = ({ x = 80, y = 104, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} fill={INK} stroke={INK} strokeLinecap="round" strokeLinejoin="round">
    <circle cx={-16} cy={-60} r={7.5} stroke="none" />
    <path d="M-24-46q8-6 16 0l1 24h-18Z" />
    <path d="M-20-24V0M-12-24V0" strokeWidth={6} />
    <path d="M-9-44L0-27M-24-44l-6 18" strokeWidth={4.5} fill="none" />
    <path d="M9-37C7-62 12-63 17-63 25-63 27-54 25-35Z" stroke="none" />
    <path d="M10-42q7-5 14 0l5 30H5Z" />
    <path d="M13-12V0M21-12V0" strokeWidth={4.5} />
    <path d="M10-40L0-27M24-40l6 16" strokeWidth={4} fill="none" />
  </g>
);

const STARS = [[20, 22], [44, 40], [64, 16], [92, 34], [112, 58], [30, 64], [146, 72], [82, 54]];

const SCENES: Record<string, { sky: string; back: React.ReactNode }> = {
  movie: {
    sky: "#3a2a4d",
    back: (
      <>
        <path d="M26 14h108v46H26Z" fill="#fff6dc" />
        <path d="M26 60L8 104h144l-18-44Z" fill="#fff6dc" opacity={0.18} />
        <path d="M72 26l20 11-20 11Z" fill="#c81e28" />
        <Sitting y={112} s={1.1} />
        <path d="M34 120V98q0-8 8-8h76q8 0 8 8v22Z" fill="#8f1a22" />
      </>
    ),
  },
  beach: {
    sky: "#bfe3ea",
    back: (
      <>
        <circle cx={128} cy={26} r={12} fill="#ffd27a" />
        <path d="M0 60h160v60H0Z" fill="#4aa3b5" />
        <path d="M0 84q20-8 40 0t40 0 40 0 40 0v36H0Z" fill="#f2d9a6" />
        <path d="M30 104V48" stroke={INK} strokeWidth={4} />
        <path d="M6 54C10 30 50 30 54 54Z" fill="#c81e28" />
        <path d="M22 54C24 38 36 38 38 54Z" fill="#fff" />
        <Standing x={98} y={110} />
      </>
    ),
  },
  sunset: {
    sky: "#f6a45c",
    back: (
      <>
        <circle cx={80} cy={66} r={32} fill="#ffe3a0" />
        <path d="M0 72l30-18 26 16 34-22 30 20 40-16v50H0Z" fill="#b4533f" opacity={0.75} />
        <path d="M0 104q80-16 160 0v16H0Z" fill="#5c2a22" />
        <Sitting y={104} s={1.1} />
      </>
    ),
  },
  stars: {
    sky: "#2b5878",
    back: (
      <>
        <path d="M128 16a14 14 0 1 0 12 22 12 12 0 0 1-12-22Z" fill="#ffe9b8" />
        {STARS.map(([x, y]) => <circle key={x} cx={x} cy={y} r={2} fill="#fff" />)}
        <path d="M44 40l20-24 28 18" stroke="#fff" strokeWidth={0.8} opacity={0.6} fill="none" />
        <path d="M0 100q80-22 160 2v18H0Z" fill="#0a6b57" />
        <Sitting y={100} />
      </>
    ),
  },
  street_food: {
    sky: "#fbe3bd",
    back: (
      <>
        <path d="M0 106h160v14H0Z" fill="#c9a27a" />
        <path d="M92 66h56v34H92Z" fill="#0a6b57" />
        <path d="M96 66V34M144 66V34" stroke={INK} strokeWidth={3} />
        <path d="M86 36l8-16h52l8 16Z" fill="#c81e28" />
        <path d="M106 20h10l-3 16h-12ZM130 20h10l5 16h-12Z" fill="#fff" />
        <circle cx={104} cy={104} r={7} fill={INK} />
        <circle cx={138} cy={104} r={7} fill={INK} />
        <path d="M104 64h22v-8h-22Z" fill={INK} />
        <path d="M110 52q-4-5 0-9M120 52q-4-5 0-9" stroke="#8a4b22" strokeWidth={2} fill="none" />
        <Standing x={50} y={110} />
      </>
    ),
  },
  cooking: {
    sky: "#d9ebe5",
    back: (
      <>
        <path d="M108 12h38v30h-38Z" fill="#fff" />
        <path d="M127 12v30M108 27h38" stroke="#7b8f86" strokeWidth={3} />
        <path d="M10 22h34v5H10Z" fill="#8a4b22" />
        <path d="M14 22V12h8v10M28 22V10h10v12Z" fill="#c98b4b" />
        <Standing x={70} y={118} s={1.12} />
        <path d="M0 88h160v32H0Z" fill="#8a4b22" />
        <path d="M0 84h160v7H0Z" fill="#c98b4b" />
        <path d="M112 68h30v16h-30Z" fill="#c81e28" />
        <path d="M108 68h38" stroke={INK} strokeWidth={4} strokeLinecap="round" />
        <path d="M121 62q-4-5 0-9M133 62q-4-5 0-9" stroke="#7b8f86" strokeWidth={2.5} fill="none" />
      </>
    ),
  },
  drive: {
    sky: "#cfe4f0",
    back: (
      <>
        <path d="M0 76l36-34 26 22 30-36 68 48v14H0Z" fill="#7b8f86" />
        <path d="M0 86h160v34H0Z" fill="#4b3a33" />
        <path d="M6 112h24M50 112h24M94 112h24M138 112h20" stroke="#ffd27a" strokeWidth={3} />
        <path d="M44 74q4-26 20-26h30q14 0 22 26Z" fill="#fff" stroke={INK} strokeWidth={3} />
        <g fill={INK}>
          <circle cx={70} cy={61} r={6} />
          <path d="M61 75q0-9 9-9t9 9ZM85 75c-2-21 3-22 7-22 8 0 9 9 8 22Z" />
        </g>
        <path d="M24 93V81q0-8 10-8h92q14 2 14 12v8Z" fill="#c81e28" />
        {[48, 114].map((x) => <circle key={x} cx={x} cy={94} r={7} fill="#fff" stroke={INK} strokeWidth={6} />)}
      </>
    ),
  },
  boat: {
    sky: "#fbd9b0",
    back: (
      <>
        <circle cx={34} cy={40} r={14} fill="#ffd27a" />
        <path d="M0 78h160v42H0Z" fill="#2f7f93" />
        <path d="M110 86V14" stroke={INK} strokeWidth={4} />
        <path d="M104 18Q72 36 70 46h34Z" fill="#c81e28" />
        <path d="M115 16q30 28 28 56h-28Z" fill="#fff" />
        <Sitting x={68} y={88} s={0.9} />
        <path d="M24 84h112q-8 24-26 24H50Q32 108 24 84Z" fill="#8a4b22" />
        <path d="M0 106q10-6 20 0t20 0 20 0 20 0 20 0 20 0 20 0 20 0v14H0Z" fill="#4aa3b5" />
      </>
    ),
  },
};

export function DateScene({ art }: { art: string }) {
  const scene = SCENES[art];
  if (!scene) return null;
  return (
    <svg viewBox="0 0 160 120" className="block w-full" aria-hidden>
      <path d="M0 0h160v120H0Z" fill={scene.sky} />
      {scene.back}
    </svg>
  );
}
