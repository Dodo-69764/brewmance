"use client";

// The match reveal (docs/06-matching.md, "The reveal"): who they are, how your weeks fit, a few
// horoscope-style cards, why you two might click, what to ask them about, icebreakers, and
// Accept / Not for me. Everything here was written once, when the match was made.
import { useState } from "react";
import { Badges } from "@/components/profile-card";
import { Actions, Alert, Button, LinkButton, control } from "@/components/ui";
import { api, message } from "@/lib/fetcher";
import type { MatchState } from "./types";
import { Waves } from "./waves";

type Match = NonNullable<MatchState["match"]>;

const TONES = ["bg-peach", "bg-blush", "bg-mint", "bg-milk", "bg-peach"];
const ICON: Record<string, string> = {
  cup: "M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5ZM16 10h2a2 2 0 0 1 0 4h-2M8 3q-1 2 0 4M11 3q-1 2 0 4",
  train: "M6 4h12a2 2 0 0 1 2 2v9a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V6a2 2 0 0 1 2-2ZM4 11h16M8 18l-2 3M16 18l2 3M8 14.5h.01M16 14.5h.01",
  heart: "M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z",
  star: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z",
  sun: "M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8ZM12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
  moon: "M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z",
  plant: "M12 21v-9M12 12C12 7 8 5 4 5c0 4 3 7 8 7ZM12 14c0-4 3-6 7-6 0 4-3 6-7 6ZM8 21h8",
  note: "M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  book: "M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2ZM4 5v16M8 7h7",
  map: "M9 4 3 6v14l6-2 6 2 6-2V4l-6 2ZM9 4v14M15 6v14",
};
const REASONS = [
  ["no_click", "We didn't click"],
  ["too_different", "Too different"],
  ["not_my_type", "Not my type"],
  ["schedule", "Our schedules wouldn't work"],
  ["other", "Something else"],
] as const;

const Icon = ({ name }: { name: string }) => (
  <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={ICON[name] ?? ICON.cup} />
  </svg>
);

const Section = ({ title, children, dark }: { title: string; children: React.ReactNode; dark?: boolean }) => (
  <section className="pass p-5 lg:p-8" style={dark ? { background: "var(--color-espresso)", color: "#fff" } : undefined}>
    <h2 className={`text-xl font-extrabold lg:text-2xl ${dark ? "text-[#ffd27a]" : "text-espresso"}`}>{title}</h2>
    <div className="mt-4">{children}</div>
  </section>
);

export function RevealView({ match, isJudge, onChange }: { match: Match; isJudge: boolean; onChange: () => void }) {
  const { other, reveal } = match;
  const [photo, setPhoto] = useState(0);
  return (
    <div className="flex flex-col gap-5 lg:gap-8">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-stretch lg:gap-8">
        <article className="pass reveal-in overflow-hidden">
          {other.photos.length > 0 && (
            <div className="relative aspect-[4/5] bg-mist lg:aspect-square">
              {/* eslint-disable-next-line @next/next/no-img-element -- avoids the image optimisation quota (docs/08) */}
              <img src={other.photos[photo]} alt={`${other.name}, photo ${photo + 1}`} className="absolute inset-0 size-full object-cover" />
              {other.photos.length > 1 && (
                <div className="absolute inset-x-0 top-3 flex justify-center gap-1.5">
                  {other.photos.map((_, i) => (
                    <button key={i} type="button" aria-label={`Photo ${i + 1}`} aria-pressed={i === photo} onClick={() => setPhoto(i)} className={`h-1.5 w-8 rounded-full ${i === photo ? "bg-white" : "bg-white/50"}`} />
                  ))}
                </div>
              )}
              {other.is_demo && <p className="absolute inset-x-3 bottom-3 rounded-lg bg-espresso/85 px-3 py-2 text-sm font-bold text-white">Demo profile · created by Team Cupid 2.0</p>}
            </div>
          )}
          <div className="p-5 lg:p-8">
            <h2 className="text-3xl font-extrabold text-espresso lg:text-4xl">{other.name}, {other.age}</h2>
            <p className="mt-1 text-lg text-mocha">{other.city}</p>
            <div className="mt-3"><Badges photo={other.verified} age={false} /></div>
            {other.title && <p className="mt-5 text-xl font-extrabold text-espresso">{other.title}</p>}
            {other.order && <p className="mt-1 text-mocha">Would order: <strong className="text-espresso">{other.order}</strong></p>}
            {other.summary && <p className="mt-4 text-lg leading-relaxed text-ink">{other.summary}</p>}
          </div>
        </article>
        <div className="flex flex-col gap-5 lg:gap-8">
          {match.rhythm?.weeks && (
            <Section title="How your weeks fit">
              <Waves weeks={match.rhythm.weeks} outcomes={match.rhythm.outcomes} names={["You", other.name]} />
            </Section>
          )}
          {reveal && (
            <Section title="Why you two might click" dark>
              <p className="text-lg leading-relaxed lg:text-xl">{reveal.why}</p>
            </Section>
          )}
        </div>
      </div>

      {reveal && (
        <section aria-labelledby="stars">
          <h2 id="stars" className="text-2xl font-extrabold text-espresso lg:text-3xl">Written in the coffee grounds</h2>
          <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(14rem,1fr))] lg:gap-6">
            {reveal.cards.map((c, i) => (
              <li key={c.title} className={`fortune ${TONES[i % TONES.length]}`} style={{ animationDelay: `${0.15 + i * 0.12}s` }}>
                <span className="grid size-12 place-items-center rounded-full bg-foam text-espresso"><Icon name={c.icon} /></span>
                <h3 className="mt-4 text-lg font-extrabold text-espresso">{c.title}</h3>
                <p className="mt-1.5 leading-relaxed text-ink">{c.text}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-5 lg:grid-cols-2 lg:gap-8">
        {other.notes.length > 0 && (
          <Section title="Things to ask them about">
            <ul className="space-y-3">
              {other.notes.map((n) => <li key={n.topic} className="rounded-xl bg-milk px-4 py-3 text-lg leading-snug text-ink">{n.text}</li>)}
            </ul>
          </Section>
        )}
        {reveal && (
          <Section title="Icebreakers">
            <ol className="space-y-3">
              {reveal.icebreakers.map((q, i) => (
                <li key={q} className="flex gap-3 text-lg leading-snug text-ink">
                  <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-signal font-extrabold text-white">{i + 1}</span>{q}
                </li>
              ))}
            </ol>
          </Section>
        )}
      </div>

      <Answer match={match} onChange={onChange} />
      {isJudge && match.has_brain && (
        <p className="text-center">
          <LinkButton href="/match/brain" variant="outline" className="sm:self-center">Judges: see how the AI matched you</LinkButton>
        </p>
      )}
    </div>
  );
}

function Answer({ match, onChange }: { match: Match; onChange: () => void }) {
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = match.other.name;

  const send = async (body: object) => {
    setBusy(true);
    setError(null);
    try {
      await api("/api/match/respond", { body });
      onChange();
    } catch (e) {
      setError(message(e));
      setBusy(false);
    }
  };

  if (match.status === "accepted" || match.status === "booked")
    return (
      <section className="pass bg-mint p-5 text-center lg:p-10">
        <h2 className="text-3xl font-extrabold text-espresso lg:text-4xl">{match.status === "booked" ? "Your coffee date is booked" : "You both said yes"}</h2>
        <p className="mt-2 text-lg text-mocha">{match.status === "booked" ? `Say hi to ${name} before you meet.` : `Your chat with ${name} is open. Next stop: a café.`}</p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <LinkButton href="/chat" className="sm:self-center">Open the chat</LinkButton>
          <LinkButton href="/booking" variant="outline" className="sm:self-center">{match.status === "booked" ? "See the date" : "Pick a café"}</LinkButton>
        </div>
      </section>
    );
  if (match.mine === "accept")
    return (
      <section className="pass p-5 text-center lg:p-10">
        <h2 className="text-2xl font-extrabold text-espresso lg:text-3xl">You said yes</h2>
        <p className="mt-2 text-lg text-mocha">Waiting for {name}. We&apos;ll keep your seat warm.</p>
      </section>
    );
  return (
    <section className="pass p-5 lg:p-10">
      <h2 className="text-2xl font-extrabold text-espresso lg:text-3xl">Coffee with {name}?</h2>
      {!declining ? (
        <Actions>
          <Button disabled={busy} onClick={() => send({ accept: true })}>Accept</Button>
          <Button variant="outline" disabled={busy} onClick={() => setDeclining(true)}>Not for me</Button>
        </Actions>
      ) : (
        <div className="mt-4 space-y-4">
          <p className="text-lg text-mocha">No problem. What didn&apos;t feel right? It helps us find a better match next time.</p>
          <div role="radiogroup" aria-label="Reason" className="flex flex-wrap gap-2">
            {REASONS.map(([id, label]) => (
              <button key={id} type="button" role="radio" aria-checked={reason === id} onClick={() => setReason(id)} className={`min-h-11 rounded-full border-2 px-4 font-bold ${reason === id ? "border-espresso bg-espresso text-white" : "border-mist text-espresso hover:border-steel"}`}>{label}</button>
            ))}
          </div>
          <label className="block">
            <span className="text-sm font-medium text-espresso">Anything else? (optional)</span>
            <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={500} rows={3} className={`${control} mt-1.5 py-3`} />
          </label>
          <Actions>
            <Button disabled={busy || !reason} onClick={() => send({ accept: false, reason_code: reason, reason: text || undefined })}>Send and pass</Button>
            <Button variant="quiet" disabled={busy} onClick={() => setDeclining(false)}>Go back</Button>
          </Actions>
          <p className="text-sm text-mocha">After passing you get a short break before your next match.</p>
        </div>
      )}
      {error && <div className="mt-4"><Alert>{error}</Alert></div>}
    </section>
  );
}
