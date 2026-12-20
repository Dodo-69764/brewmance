import { Heart } from "./guard";

const INK = "var(--color-espresso)";

/** Two rails on wooden sleepers. The text colour is the rail colour. */
export const Track = ({ className, style }: { className?: string; style?: React.CSSProperties }) => (
  <div aria-hidden className={`track ${className ?? ""}`} style={style} />
);

const Passenger = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`} stroke="none" fill={INK}>
    <path d="M-10 13C-10 3 10 3 10 13Z" />
    <circle r={7.5} cy={-2} fill="#f0c39a" />
    <path d="M-8-2C-9-13 9-13 8-2 4-7-4-7-8-2Z" />
    <circle cx={1} cy={0} r={1.2} />
    <circle cx={5.500} cy={0} r={1.2} />
    <path d="M1 3q2 2 4 0" fill="none" stroke={INK} strokeWidth={1.4} />
  </g>
);

const Wheel = ({ x, r = 12 }: { x: number; r?: number }) => (
  <g transform={`translate(${x} ${104 - r})`}>
    <g className="train-wheel">
      <circle r={r} fill="#fff" />
      <path d={`M0-${r}V${r}M-${r} 0H${r}`} strokeWidth={3} />
    </g>
    <circle r={3} fill={INK} stroke="none" />
  </g>
);

/** A little station with a red roof, drawn like the train. It stands just above the track. */
export const Station = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 90 76" className={`overflow-visible ${className ?? ""}`} aria-hidden>
    <g stroke={INK} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round">
      <rect x={60} y={6} width={10} height={20} fill="var(--color-brew-dark)" />
      <rect x={14} y={30} width={62} height={42} rx={3} fill="#fbd9b0" />
      <path d="M5 35L45 7l40 28Z" fill="var(--color-signal)" />
      <circle cx={45} cy={24} r={6} fill="#fff" strokeWidth={3} />
      <path d="M45 20v4h3" strokeWidth={2} />
      <rect x={20} y={42} width={12} height={12} rx={2} fill="#ffe9b8" strokeWidth={3} />
      <rect x={58} y={42} width={12} height={12} rx={2} fill="#ffe9b8" strokeWidth={3} />
      <path d="M37 72V55a8 8 0 0 1 16 0v17" fill="var(--color-brew-dark)" />
      <path d="M6 72h78" strokeWidth={5} />
    </g>
  </svg>
);

/** A little steam train that faces right. Wrap it in a mirrored box to face left. */
export function Train({ color, beam, className }: { color: string; beam?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 300 110" className={`overflow-visible ${className ?? ""}`} aria-hidden>
      {beam && <path className="train-beam" d="M276 58L430 14V110Z" fill="#ffd27a" />}
      <g stroke={INK} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round">
        <g className="train-smoke" stroke="none">
          <Heart at="translate(242 8) scale(.9)" fill={color} />
          <Heart at="translate(242 8) scale(.9)" fill={color} />
          <Heart at="translate(242 8) scale(.9)" fill={color} />
        </g>
        <path d="M122 82h18" strokeWidth={6} />
        <rect x={6} y={34} width={118} height={56} rx={9} fill={color} />
        <rect x={2} y={25} width={126} height={11} rx={5} fill={INK} />
        {[16, 51, 86].map((x) => <rect key={x} x={x} y={45} width={28} height={25} rx={4} fill="#ffe9b8" strokeWidth={4} />)}
        <Passenger x={65} y={56} />
        <path d="M194 46h66a14 14 0 0 1 14 14v30h-80Z" fill={color} />
        <path d="M212 46v44" strokeWidth={4} opacity={0.35} />
        <path d="M233 44V25h18v19" fill={INK} />
        <path d="M227 22h30" strokeWidth={8} />
        <rect x={138} y={22} width={58} height={68} rx={6} fill={color} />
        <path d="M134 19h66" strokeWidth={9} />
        <rect x={150} y={34} width={34} height={27} rx={4} fill="#ffe9b8" strokeWidth={4} />
        <path d="M276 84l18 18h-30Z" fill={INK} />
        <circle cx={276} cy={58} r={8} fill="#ffd27a" />
        <Heart at="translate(238 72) scale(.95)" fill="#fff" />
        <Wheel x={32} /><Wheel x={98} /><Wheel x={160} r={14} /><Wheel x={204} /><Wheel x={242} />
      </g>
    </svg>
  );
}
