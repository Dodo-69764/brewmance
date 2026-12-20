/** Drawings of everything that can go in the briefcase. The names are the item ids in question_bank. */
const RED = "var(--color-signal)";
const GREEN = "var(--color-green)";
const BREW = "var(--color-brew)";
const DARK = "var(--color-brew-dark)";
const INK = "var(--color-espresso)";
const GOLD = "#ffd27a";
const SKY = "#8ec5d6";
const HEART = "M0 8C-9 2-6-5-2-4-.5-3.6 0-2.4 0-1.5 0-2.4.5-3.6 2-4 6-5 9 2 0 8Z";

const ITEMS: Record<string, React.ReactNode> = {
  umbrella: <><path d="M24 25v13a4 4 0 0 0 8 0" fill="none" /><path d="M5 25C6 2 42 2 43 25c-4-4-9-4-12 0-4-4-10-4-14 0-3-4-8-4-12 0Z" fill={RED} /><path d="M24 8V4" /></>,
  notebook: <><rect x={11} y={6} width={28} height={36} rx={3} fill={GREEN} /><path d="M18 6v36M7 14h7M7 24h7M7 34h7" /><path d="M24 16h9M24 22h6" stroke="#fff" /></>,
  camera: <><path d="M15 14l3-6h12l3 6" fill={DARK} /><rect x={4} y={14} width={40} height={26} rx={4} fill={BREW} /><circle cx={24} cy={27} r={9} fill="#fff" /><circle cx={24} cy={27} r={4} fill={INK} /><path d="M37 20h1" /></>,
  chai_flask: <><rect x={15} y={4} width={18} height={9} rx={2} fill={RED} /><rect x={12} y={13} width={24} height={31} rx={5} fill={GREEN} /><path d="M12 22h24M12 36h24" stroke="#fff" /><path d="M24 25l4 4-4 4-4-4Z" fill={GOLD} stroke="none" /></>,
  novel: <><path d="M24 12C18 7 10 7 4 9v29c7-2 14-1 20 4 6-5 13-6 20-4V9c-6-2-14-2-20 3Z" fill="#fff" /><path d="M24 12v30" /><path d="M10 17q5-1 9 1M10 24q5-1 9 1" strokeWidth={2} /><path d="M30 8v15l4-3 4 3V8Z" fill={RED} /></>,
  speaker: <><rect x={11} y={4} width={26} height={40} rx={6} fill={RED} /><circle cx={24} cy={30} r={8} fill="#fff" /><circle cx={24} cy={30} r={2} fill={INK} /><circle cx={24} cy={13} r={3} fill={GOLD} /></>,
  first_aid: <><path d="M17 14V9a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v5" fill="none" /><rect x={4} y={14} width={40} height={27} rx={4} fill="#fff" /><path d="M21 19h6v5h5v6h-5v6h-6v-6h-5v-6h5Z" fill={RED} stroke="none" /></>,
  cards: <><rect x={7} y={10} width={21} height={30} rx={3} fill={SKY} transform="rotate(-12 18 24)" /><g transform="rotate(9 30 24)"><rect x={20} y={9} width={21} height={30} rx={3} fill="#fff" /><path d={HEART} transform="translate(30.5 22)" fill={RED} stroke="none" /></g></>,
  sketchbook: <><rect x={6} y={9} width={30} height={34} rx={3} fill="#fff" /><path d="M12 5v7M19 5v7M26 5v7" /><path d="M10 37l7-9 5 5 4-5 6 9Z" fill={GREEN} stroke="none" /><path d="M29 33l3-9 9-14 5 3-9 14Z" fill={GOLD} /></>,
  powerbank: <><rect x={12} y={9} width={24} height={35} rx={5} fill={SKY} /><path d="M20 9V4h8v5" fill="#fff" /><path d="M26 16l-8 12h6l-2 9 8-12h-6Z" fill={GOLD} strokeWidth={2} /></>,
  snacks: <><path d="M8 9l5 3 4-3 4 3 3-3 3 3 4-3 4 3 5-3-3 34H11Z" fill={GOLD} /><circle cx={24} cy={27} r={8} fill={RED} /><path d="M20 28q4 4 8 0M21 24v.1M27 24v.1" stroke="#fff" /></>,
  map: <><path d="M4 11l13-5 14 5 13-5v31l-13 5-14-5-13 5Z" fill="#f2e2b8" /><path d="M17 6v31M31 11v31" strokeWidth={2} /><path d="M9 31q5-9 11-5t9-7" stroke={RED} strokeDasharray="3 4" fill="none" /><path d="M34 15l5 5M39 15l-5 5" stroke={RED} /></>,
  journal: <><rect x={9} y={5} width={30} height={38} rx={3} fill={DARK} /><path d="M33 5v38" stroke={GOLD} strokeWidth={4} /><path d={HEART} transform="translate(20 20)" fill="#fff" stroke="none" /></>,
  football: <><circle cx={24} cy={24} r={19} fill="#fff" /><path d="M24 15l8 6-3 9H19l-3-9Z" fill={INK} /><path d="M24 15V6M32 21l9-3M29 30l6 8M19 30l-6 8M16 21l-9-3" /></>,
  headphones: <><path d="M8 31v-7a16 16 0 0 1 32 0v7" fill="none" strokeWidth={4} /><rect x={4} y={26} width={10} height={16} rx={4} fill={RED} /><rect x={34} y={26} width={10} height={16} rx={4} fill={RED} /></>,
  perfume: <><rect x={18} y={4} width={12} height={7} rx={2} fill={GOLD} /><path d="M20 11h8v5h-8Z" fill="#fff" /><rect x={9} y={16} width={30} height={27} rx={7} fill="var(--color-blush)" /><path d="M9 29h30v7a7 7 0 0 1-7 7H16a7 7 0 0 1-7-7Z" fill="#ee8f95" /></>,
  laptop: <><rect x={8} y={8} width={32} height={24} rx={3} fill={INK} /><rect x={12} y={12} width={24} height={16} fill={SKY} stroke="none" /><path d="M3 34h42l-3 7H6Z" fill="#fff" /></>,
  plant: <><path d="M24 29V15" /><path d="M24 20C12 21 9 13 10 8c9 0 14 4 14 12Z" fill={GREEN} /><path d="M24 16c0-8 5-12 13-12 1 8-3 13-13 12Z" fill={GREEN} /><path d="M12 28h24l-3 16H15Z" fill={BREW} /></>,
  tea_set: <><path d="M33 21h5a5 5 0 0 1 0 11h-6" fill="none" /><path d="M8 17h26v10a13 13 0 0 1-26 0Z" fill="#fff" /><path d="M8 24h26" stroke={RED} /><path d="M4 44h34" strokeWidth={4} /><path d="M16 11q-3-3 0-6M25 11q-3-3 0-6" stroke={BREW} fill="none" /></>,
  swiss_knife: <><path d="M15 23L31 4q6 4 1 10l-9 12Z" fill="#fff" /><path d="M12 25L3 14l4-3 10 10Z" fill="#fff" /><g transform="rotate(12 26 29)"><rect x={7} y={22} width={37} height={15} rx={7} fill={RED} /><path d="M25 26v7M21 29h8" stroke="#fff" /></g></>,
  sunglasses: <><path d="M4 18l4-6M44 18l-4-6" /><path d="M4 18h16v7a8 8 0 0 1-16 0ZM28 18h16v7a8 8 0 0 1-16 0Z" fill={INK} /><path d="M20 21q4-4 8 0" fill="none" /><path d="M9 22l3 5M33 22l3 5" stroke="#fff" /></>,
  torch: <><g transform="rotate(-40 24 24)"><path d="M15 8h18l-4 11H19Z" fill={RED} /><rect x={19} y={19} width={10} height={25} rx={3} fill={SKY} /><path d="M24 25v5" stroke="#fff" /></g><path d="M3 19l5 1M8 7l4 4M20 3l1 5" stroke={BREW} /></>,
  cricket_bat: <><g transform="rotate(38 24 24)"><path d="M21 2h6v14h-6Z" fill={RED} /><path d="M17 16h14v26q-7 6-14 0Z" fill={GOLD} /><path d="M24 22v18" strokeWidth={2} /></g><circle cx={38} cy={38} r={6} fill={RED} /><path d="M35 35q3 3 6 5" stroke="#fff" strokeWidth={2} /></>,
  candle: <><path d="M24 4c7 8 5 13 0 13s-7-5 0-13Z" fill={GOLD} /><path d="M24 17v4" /><path d="M16 21h16v20H16Z" fill="#fff" /><path d="M16 27q4 5 7 0t9 1" fill="none" stroke={BREW} /><path d="M9 42h30" strokeWidth={4} /></>,
  compass: <><circle cx={24} cy={27} r={17} fill="#fff" /><path d="M24 10V5M20 5h8" /><path d="M31 20l-4 10-10 4 4-10Z" fill={RED} /><circle cx={24} cy={27} r={1.5} fill={INK} /></>,
  chocolate: <><path d="M10 4h28v22H10Z" fill={DARK} /><path d="M19 4v20M29 4v20M10 14h28" strokeWidth={2} /><path d="M7 23l6 4 5-4 6 4 6-4 5 4 6-4v21H7Z" fill={RED} /><path d={HEART} transform="translate(24 33)" fill="#fff" stroke="none" /></>,
  postcards: <><rect x={8} y={7} width={34} height={23} rx={2} fill={SKY} transform="rotate(8 24 20)" /><rect x={4} y={16} width={36} height={25} rx={2} fill="#fff" /><path d="M22 20v17M9 25h8M9 31h8" strokeWidth={2} /><rect x={28} y={20} width={8} height={9} fill={RED} strokeWidth={2} /></>,
  dice: <><rect x={4} y={18} width={23} height={23} rx={5} fill="#fff" transform="rotate(-10 15 30)" /><rect x={22} y={6} width={21} height={21} rx={5} fill={RED} transform="rotate(14 32 16)" /><path d="M11 26v.1M21 34v.1M16 30v.1" strokeWidth={5} /><path d="M29 12v.1M36 21v.1" strokeWidth={5} stroke="#fff" /></>,
  alarm_clock: <><path d="M13 39l-5 5M35 39l5 5" /><circle cx={11} cy={11} r={6} fill={GOLD} /><circle cx={37} cy={11} r={6} fill={GOLD} /><circle cx={24} cy={26} r={16} fill={RED} /><circle cx={24} cy={26} r={10} fill="#fff" /><path d="M24 20v6l4 3" /></>,
  guitar: <><g transform="rotate(38 24 24)"><path d="M22 1h5v22h-5Z" fill={DARK} /><path d="M24 19c9 0 8 7 6 9 8 4 5 18-6 18S10 32 18 28c-2-2-3-9 6-9Z" fill={BREW} /><circle cx={24} cy={31} r={4} fill={INK} /><path d="M20 39h8" /></g></>,
  binoculars: <><path d="M11 8h8v10h10V8h8l6 24H28v-8h-8v8H5Z" fill={GREEN} /><circle cx={13} cy={34} r={9} fill={SKY} /><circle cx={35} cy={34} r={9} fill={SKY} /></>,
  pillow: <><path d="M6 10q18 6 36 0 2 3-1 14 3 11 1 15-18-6-36 0-2-4 1-15-3-11-1-14Z" fill="var(--color-blush)" /><path d="M14 18q5 2 8 0M27 31q4 2 8 0" strokeWidth={2} /></>,
};

/** Unknown items get a plain parcel, so new items in the database never look broken. */
export const ItemIcon = ({ id, className }: { id: string; className?: string }) => (
  <svg viewBox="0 0 48 48" className={className} stroke={INK} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {ITEMS[id] ?? <><rect x={6} y={12} width={36} height={28} rx={3} fill={BREW} /><path d="M24 12v28M6 22h36" stroke="#fff" /></>}
  </svg>
);
