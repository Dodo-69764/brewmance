"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Guard } from "@/components/guard";
import { Track, Train } from "@/components/train";
import { Actions, Alert, Button, LinkButton, Loading, Screen } from "@/components/ui";
import type { BookingState } from "@/components/chat/types";
import { api, message } from "@/lib/fetcher";
import { useStep } from "@/lib/hooks";

const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
const dayKey = (iso: string) => new Date(iso).toDateString();
const hour = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
const longWhen = (iso: string) => new Date(iso).toLocaleString(undefined, { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });

export default function Booking() {
  const { me, error, refetch } = useStep("/match");
  const client = useQueryClient();
  const state = useQuery({ queryKey: ["booking"], queryFn: () => api<BookingState>("/api/booking"), enabled: !!me, staleTime: 0, retry: false, meta: { private: true } });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [changing, setChanging] = useState(false);
  const [calling, setCalling] = useState(false);

  if (!me || !state.data) {
    if (me && state.error)
      return (
        <Screen art="looking" title="No café date yet" intro={message(state.error)}>
          <LinkButton href="/match" variant="outline" className="mt-auto lg:mt-0">Back to my match</LinkButton>
        </Screen>
      );
    return <Loading error={error ?? state.error} retry={me ? state.refetch : refetch} />;
  }

  const s = state.data;
  const b = s.booking;
  const act = async (path: string, body?: unknown) => {
    setBusy(true);
    setProblem("");
    try {
      const next = await api<BookingState>(path, { body: body ?? {} });
      client.setQueryData(["booking"], next);
      client.invalidateQueries({ queryKey: ["chat"] });
      client.invalidateQueries({ queryKey: ["match"] });
      setChanging(false);
      setCalling(false);
    } catch (e) {
      setProblem(message(e));
      state.refetch();
    } finally {
      setBusy(false);
    }
  };

  const booked = b?.status === "confirmed";
  const title = booked ? `Coffee with ${s.other.name} is booked` : `Where are you two headed?`;
  const intro = booked
    ? "Show up, order something warm, and say hello. Discount coupons for partner cafés are coming soon."
    : `Ride the ${s.city} coffee line to a real café, grab a seat on one of its trains, and ${s.other.name} gets to say yes.${s.other.is_demo ? ` ${s.other.name} is a demo profile, so it's a yes straight away.` : ""}`;

  return (
    <Screen layout="wide" art={booked ? "drinking" : "looking"} says={booked ? "See you there!" : undefined} title={title} intro={intro} back="/chat">
      {b && !changing && (
        <DateTicket b={b} other={s.other.name}>
          {b.status === "proposed" && !b.mine ? (
            <Actions>
              <Button disabled={busy} onClick={() => act("/api/booking/respond", { accept: true })}>Yes, see you there</Button>
              <Button variant="outline" disabled={busy} onClick={() => act("/api/booking/respond", { accept: false })}>I can&apos;t make it</Button>
            </Actions>
          ) : calling ? (
            <div className="space-y-3">
              <p className="font-semibold text-espresso">{booked ? `Call off the date? ${s.other.name} will see it in your chat.` : "Take back your suggestion?"}</p>
              <Actions>
                <Button disabled={busy} onClick={() => act("/api/booking/cancel")}>{booked ? "Call it off" : "Take it back"}</Button>
                <Button variant="quiet" disabled={busy} onClick={() => setCalling(false)}>Keep it</Button>
              </Actions>
            </div>
          ) : (
            <Actions>
              <LinkButton href="/chat">Back to the chat</LinkButton>
              {b.status === "proposed" && <Button variant="outline" disabled={busy} onClick={() => setChanging(true)}>Pick another</Button>}
              <Button variant="quiet" disabled={busy} onClick={() => setCalling(true)}>{booked ? "Call off the date" : "Take back the suggestion"}</Button>
            </Actions>
          )}
        </DateTicket>
      )}
      {(!b || changing) && <Picker state={s} busy={busy} onPick={(slot) => act("/api/booking/propose", { slot_id: slot })} onCancel={changing ? () => setChanging(false) : undefined} />}
      {problem && <Alert>{problem}</Alert>}
    </Screen>
  );
}

/** The date as a train ticket: the café on the stub, the time and status on the body. */
function DateTicket({ b, other, children }: { b: NonNullable<BookingState["booking"]>; other: string; children: React.ReactNode }) {
  const booked = b.status === "confirmed";
  return (
    <div className="pass pass-side pass-in flex flex-col lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className={`pass-stub p-6 lg:p-10 ${booked ? "bg-mint" : "bg-peach"}`}>
        <p className="text-xs font-bold tracking-widest text-mocha uppercase">Meet at</p>
        <h2 className="mt-1 text-3xl font-extrabold text-espresso lg:text-4xl">{b.cafe.name}</h2>
        <p className="mt-1 text-mocha">{b.cafe.address ?? b.cafe.area}</p>
        {b.cafe.maps_url && <a href={b.cafe.maps_url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block font-bold text-green underline-offset-4 hover:underline">Open in Google Maps</a>}
      </div>
      <div className="relative flex flex-col gap-5 p-6 lg:p-10">
        <span aria-hidden className={`stamp absolute top-5 right-5 -rotate-6 rounded-md border-4 px-3 py-1 text-sm font-extrabold tracking-widest uppercase ${booked ? "border-green text-green" : "border-brew-dark text-brew-dark"}`}>
          {booked ? "Booked" : "Pending"}
        </span>
        <div>
          <p className="text-xs font-bold tracking-widest text-mocha uppercase">When</p>
          <p className="mt-1 pr-24 text-2xl font-extrabold text-espresso">{longWhen(b.starts_at)}</p>
          <p className="text-sm text-mocha">About {b.minutes} minutes. Bring nothing but yourself.</p>
        </div>
        <p className="font-semibold text-espresso">
          {booked ? `You and ${other} are both going.` : b.mine ? `Waiting for ${other} to say yes.` : `${other} suggested this. Does it work for you?`}
        </p>
        <div className="rounded-xl border-2 border-dashed border-brew/50 bg-peach/30 px-4 py-3 text-sm text-mocha">
          <strong className="text-espresso">Coupon:</strong> coming soon. Partner cafés will give Brewmance dates a discount.
        </div>
        {children}
      </div>
    </div>
  );
}

/** Each time of day runs its own little train. */
const trainFor = (iso: string) => {
  const h = new Date(iso).getHours();
  return h < 13 ? "Brunch Express" : h < 17 ? "Afternoon Slow Train" : "Golden Hour Special";
};
/** Station boards use the 24-hour clock. */
const board = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });
/** Short name for the line: "FLOC (For the Love of Coffee)" → "FLOC". */
const stop = (name: string) => name.replace(/\s*\(.*\)$/, "");
const flaps = (text: string) => text.split("").map((c, i) => <span key={`${i}-${c}`} className={c === ":" || c === " " ? "px-0.5" : "flap"}>{c}</span>);

/** The cafés as stops on one line (the train rides to the one you pick), a departures board for its times, and the ticket filling in as you go. */
function Picker({ state, busy, onPick, onCancel }: { state: BookingState; busy: boolean; onPick: (slot: string) => void; onCancel?: () => void }) {
  const [cafeId, setCafeId] = useState<string | null>(null);
  const [dayId, setDayId] = useState<string | null>(null);
  const [slotId, setSlotId] = useState<string | null>(null);
  const cafes = state.cafes;
  const at = cafes.findIndex((c) => c.id === cafeId);
  const cafe = cafes[at];
  const days = cafe ? [...new Map(cafe.slots.map((x) => [dayKey(x.starts_at), x.starts_at])).entries()] : [];
  const today = dayId ?? days[0]?.[0] ?? null;
  const times = cafe && today ? cafe.slots.filter((x) => dayKey(x.starts_at) === today) : [];
  const slot = cafe?.slots.find((x) => x.id === slotId);

  const choose = (id: string) => { setCafeId(id); setDayId(null); setSlotId(null); };
  // The Guard picks: a random café with a free table, and a random one of its times.
  const surprise = () => {
    const open = cafes.filter((c) => c.slots.length);
    const c = open[Math.floor(Math.random() * open.length)];
    if (!c) return;
    const x = c.slots[Math.floor(Math.random() * Math.min(c.slots.length, 9))];
    setCafeId(c.id); setDayId(dayKey(x.starts_at)); setSlotId(x.id);
  };

  if (!cafes.length) return <p className="text-mocha">There are no cafés in {state.city} yet. We&apos;re adding more soon.</p>;
  const n = cafes.length;
  const pos = (i: number) => (n === 1 ? 50 : 9 + (i / (n - 1)) * 82);

  return (
    <div className="space-y-6">
      {/* The line: every café is a stop. */}
      <section aria-labelledby="line-title" className="rounded-3xl bg-foam px-4 pt-5 pb-2 shadow-sm">
        <div className="flex flex-wrap items-baseline justify-between gap-2 px-2">
          <h2 id="line-title" className="text-xl font-extrabold text-espresso">The {state.city} coffee line</h2>
          <p className="text-sm font-semibold text-mocha">{cafe ? `Next stop: ${cafe.name}` : "Tap a stop to ride there"}</p>
        </div>
        <div className="overflow-x-auto pb-3">
          <div className="relative mx-auto h-48 min-w-[34rem]">
            <Track className="absolute top-20 right-0 left-0 text-steel/60" />
            {at >= 0 && <Track className="route-done absolute top-20 left-0 text-signal" style={{ width: `${pos(at)}%` }} />}
            {at >= 0 && (
              <div className="route-train absolute top-[1.15rem] w-28 -translate-x-1/2" style={{ left: `${pos(at)}%` }}>
                <Train color="var(--color-signal)" />
              </div>
            )}
            {cafes.map((c, i) => (
              <button key={c.id} type="button" aria-pressed={i === at} onClick={() => choose(c.id)}
                className="group absolute top-[5.4rem] flex -translate-x-1/2 flex-col items-center focus-visible:outline-none" style={{ left: `${pos(i)}%` }}>
                <span aria-hidden className={`size-5 rounded-full border-4 border-espresso transition-transform group-hover:scale-125 ${i === at ? "bg-signal" : "bg-foam"}`} />
                <span className={`station-board mt-2 group-focus-visible:ring-4 group-focus-visible:ring-signal/40 ${i === at ? "is-here" : ""} ${i % 2 ? "mt-11" : ""}`}>{stop(c.name)}</span>
                <span className={`mt-1 text-xs font-bold ${i === at ? "text-signal" : "text-mocha"}`}>{c.area}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        {/* The departures board for the chosen café. */}
        <section aria-label="Departures" className="rounded-3xl bg-espresso p-5 text-foam shadow-lg lg:p-6">
          <div className="flex items-center justify-between gap-3 border-b-2 border-white/15 pb-3">
            <p className="text-xs font-extrabold tracking-[0.25em] text-[#ffd27a] uppercase">Departures</p>
            <p className="truncate text-sm font-bold text-white/70">{cafe ? `${cafe.name} · Platform ${at + 1}` : "Pick a stop first"}</p>
          </div>
          {!cafe ? (
            <div className="grid min-h-56 place-items-center text-center">
              <div>
                <p className="departures-clock" aria-hidden>{flaps("--:--")}</p>
                <p className="mt-3 text-white/70">Choose a café on the line above, or let the Guard pick one.</p>
              </div>
            </div>
          ) : !days.length ? (
            <p className="py-10 text-center text-white/80">Every table here is taken this week. Try the next stop.</p>
          ) : (
            <div key={cafe.id} className="board-in">
              <div role="radiogroup" aria-label="Day" className="mt-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
                {days.map(([key, iso]) => (
                  <button key={key} type="button" role="radio" aria-checked={today === key} onClick={() => { setDayId(key); setSlotId(null); }}
                    className={`min-h-10 shrink-0 rounded-full px-4 text-sm font-extrabold ${today === key ? "bg-[#ffd27a] text-espresso" : "bg-white/10 text-white hover:bg-white/20"}`}>{day(iso)}</button>
                ))}
              </div>
              <ul role="radiogroup" aria-label="Time" className="mt-4 divide-y-2 divide-dashed divide-white/15">
                {times.map((x) => {
                  const on = slotId === x.id;
                  return (
                    <li key={x.id}>
                      <button type="button" role="radio" aria-checked={on} onClick={() => setSlotId(x.id)}
                        className={`grid w-full grid-cols-[5.5rem_1fr_auto] items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors ${on ? "bg-signal" : "hover:bg-white/10"}`}>
                        <span className="text-3xl font-extrabold text-[#ffd27a] tabular-nums" key={`${x.id}-${on}`}>{flaps(board(x.starts_at))}</span>
                        <span>
                          <span className="block font-extrabold text-white">{trainFor(x.starts_at)}</span>
                          <span className="block text-sm text-white/70">to {cafe.name}, {cafe.area}</span>
                        </span>
                        <span className={`rounded-md px-2 py-1 text-xs font-extrabold tracking-wider uppercase ${on ? "bg-white text-signal" : "border-2 border-green text-[#7fe0b0]"}`}>{on ? "Your seat" : "Boarding"}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          {cafe?.maps_url && <a href={cafe.maps_url} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block text-sm font-bold text-[#ffd27a] underline-offset-4 hover:underline">See {cafe.name} on Google Maps</a>}
        </section>

        {/* The ticket, filling in as you choose. */}
        <section aria-label="Your ticket" className="flex flex-col gap-4">
          <div className="pass flex overflow-hidden">
            <div className="grid w-28 shrink-0 place-items-center bg-mint p-2 lg:w-32">
              <Guard pose={slot ? "drinking" : cafe ? "conductor" : "looking"} className="w-full" />
            </div>
            <dl className="relative flex-1 space-y-2.5 border-l-4 border-dashed border-milk p-4 text-sm">
              {slot && <span aria-hidden key={slot.id} className="ticket-pop absolute top-3 right-3 -rotate-12 rounded-md border-4 border-green px-2 py-0.5 text-xs font-extrabold tracking-widest text-green uppercase">Ready</span>}
              <p className="text-xs font-extrabold tracking-[0.2em] text-mocha uppercase">Ticket for two</p>
              <div><dt className="text-xs font-bold text-mocha">With</dt><dd className="font-extrabold text-espresso">{state.other.name}</dd></div>
              <div><dt className="text-xs font-bold text-mocha">Stop</dt><dd className="font-extrabold text-espresso">{cafe ? `${cafe.name}, ${cafe.area}` : "…"}</dd></div>
              <div><dt className="text-xs font-bold text-mocha">Departs</dt><dd className="font-extrabold text-espresso">{slot ? `${day(slot.starts_at)}, ${hour(slot.starts_at)}` : "…"}</dd></div>
              <div><dt className="text-xs font-bold text-mocha">Coupon</dt><dd className="text-mocha">Coming soon</dd></div>
            </dl>
          </div>
          <Button disabled={busy || !slot} onClick={() => slot && onPick(slot.id)}>
            {busy ? "Sending…" : slot ? `Suggest this to ${state.other.name}` : "Pick a stop and a time"}
          </Button>
          <Button variant="outline" disabled={busy} onClick={surprise}>Let the Guard pick</Button>
          {onCancel && <Button variant="quiet" disabled={busy} onClick={onCancel}>Keep the current one</Button>}
        </section>
      </div>
    </div>
  );
}
