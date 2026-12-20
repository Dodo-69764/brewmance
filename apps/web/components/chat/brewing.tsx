/** "Typing…" in Brewmance: a small cup fills with coffee and steams while the other person writes. */
export function Brewing({ name, ai }: { name: string; ai?: boolean }) {
  return (
    <div className="msg-in flex items-end gap-2" role="status" aria-live="polite">
      <div className="flex items-center gap-3 rounded-2xl rounded-bl-md border-2 border-green/30 bg-mint/60 px-4 py-2.5">
        <svg viewBox="0 0 40 40" className="size-9 shrink-0 overflow-visible" aria-hidden>
          <path className="brew-steam" d="M15 9q-3-3 0-6" fill="none" stroke="var(--color-brew)" strokeWidth={2.5} strokeLinecap="round" />
          <path className="brew-steam" d="M22 9q-3-3 0-6" fill="none" stroke="var(--color-brew)" strokeWidth={2.5} strokeLinecap="round" />
          <clipPath id="brew-cup"><path d="M7 13h24l-3 20q-1 4-5 4h-8q-4 0-5-4Z" /></clipPath>
          <g clipPath="url(#brew-cup)"><rect className="brew-fill" x={5} y={13} width={28} height={25} fill="var(--color-brew-dark)" /></g>
          <path d="M7 13h24l-3 20q-1 4-5 4h-8q-4 0-5-4Z" fill="none" stroke="var(--color-espresso)" strokeWidth={2.5} strokeLinejoin="round" />
          <path d="M30 17q6 0 5 5t-6 5" fill="none" stroke="var(--color-espresso)" strokeWidth={2.5} strokeLinecap="round" />
        </svg>
        <span className="text-sm font-semibold text-green">{name} is brewing a reply{ai ? " (AI)" : ""}…</span>
      </div>
    </div>
  );
}
