"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { Brewing } from "@/components/chat/brewing";
import { Safety } from "@/components/chat/safety";
import { Guard } from "@/components/guard";
import { Alert, BackButton, LinkButton, Loading, Wordmark } from "@/components/ui";
import { api, message } from "@/lib/fetcher";
import { useStep } from "@/lib/hooks";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { BookingState, Chat, Msg } from "@/components/chat/types";

const MAX = 1000;
const TYPING_MS = 4000;
const time = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });
const firstName = (name: string) => name.replace(/\s*\(.*\)$/, "").split(" ")[0];

const CLOSED = {
  you_unmatched: "You ended this match, so the chat is gone for both of you.",
  you_blocked: "You blocked this person, so the chat is gone for both of you.",
  they_ended: "This match has ended, so the chat is gone and nobody can reply.",
} as const;

export default function ChatPage() {
  const { me, error, refetch } = useStep("/match");
  const client = useQueryClient();
  // Messages are another person's words: never saved on the device.
  const chat = useQuery({ queryKey: ["chat"], queryFn: () => api<Chat>("/api/chat"), enabled: !!me, staleTime: 0, retry: false, meta: { private: true } });
  const [aiWaiting, setAiWaiting] = useState(0);
  const booking = useQuery({ queryKey: ["booking"], queryFn: () => api<BookingState>("/api/booking"), enabled: !!chat.data?.open, staleTime: 0, meta: { private: true } });
  const [extra, setExtra] = useState<Msg[]>([]);
  const [typingAt, setTypingAt] = useState(0);
  const [now, setNow] = useState(0);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState("");
  const channel = useRef<RealtimeChannel | null>(null);
  const lastTyping = useRef(0);
  const end = useRef<HTMLDivElement>(null);
  const myId = me?.profile?.id;
  const data = chat.data;
  const matchId = data?.match_id;
  const otherId = data?.other.id;

  // Saved messages plus any that arrived live, once each, in order.
  const seen = new Set<number>();
  const messages = [...(data?.messages ?? []), ...extra].filter((m) => !seen.has(m.id) && seen.add(m.id)).sort((a, b) => a.id - b.id);

  const refresh = useCallback(() => {
    chat.refetch();
    client.invalidateQueries({ queryKey: ["booking"] });
    client.invalidateQueries({ queryKey: ["match"] });
  }, [chat, client]);

  const arrived = useCallback((m: Msg) => {
    setExtra((x) => (x.some((y) => y.id === m.id) ? x : [...x, m]));
    if (m.sender_id && m.sender_id === otherId) { setTypingAt(0); setAiWaiting(0); }
    if (m.kind === "system") { setAiWaiting(0); refresh(); }
  }, [otherId, refresh]);

  // Live: new messages from the database, and "typing" pings that are never stored.
  useEffect(() => {
    if (!matchId || !myId) return;
    const sb = supabaseBrowser();
    const ch = sb
      .channel(`chat:${matchId}`, { config: { broadcast: { self: false } } })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `match_id=eq.${matchId}` }, (p) => arrived(p.new as Msg))
      .on("broadcast", { event: "typing" }, ({ payload }) => { if (payload?.from !== myId) setTypingAt(Date.now()); })
      .subscribe();
    channel.current = ch;
    return () => { channel.current = null; sb.removeChannel(ch); };
  }, [matchId, myId, arrived]);

  // A safety net if the live connection drops: quick while an AI reply is brewing, slow otherwise.
  useEffect(() => {
    if (!data?.open) return;
    const t = setInterval(() => chat.refetch(), aiWaiting ? 4000 : 20_000);
    return () => clearInterval(t);
  }, [data?.open, aiWaiting, chat]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const count = messages.length;
  useEffect(() => { end.current?.scrollIntoView({ block: "end", behavior: count > 1 ? "smooth" : "auto" }); }, [count]);

  if (!me || !data) {
    if (chat.error && me)
      return (
        <ChatShell>
          <div className="pass pass-in mx-auto mt-6 flex max-w-xl flex-col items-center gap-4 p-8 text-center">
            <Guard pose="looking" className="w-40" />
            <h1 className="text-3xl font-extrabold text-espresso">No chat yet</h1>
            <p className="text-mocha">{message(chat.error)}</p>
            <LinkButton href="/match" className="sm:self-center">Back to my match</LinkButton>
          </div>
        </ChatShell>
      );
    return <Loading error={error ?? chat.error} retry={me ? chat.refetch : refetch} />;
  }

  const other = data.other;
  const name = firstName(other.name);
  const brewing = data.open && (aiWaiting > 0 ? now - aiWaiting < 60_000 : typingAt > 0 && now - typingAt < TYPING_MS);
  const aiOut = data.ai_left === 0;

  const typing = (text: string) => {
    setDraft(text);
    if (!channel.current || !text || Date.now() - lastTyping.current < 2000) return;
    lastTyping.current = Date.now();
    channel.current.send({ type: "broadcast", event: "typing", payload: { from: myId } });
  };

  const send = async (text = draft) => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setProblem("");
    try {
      const res = await api<{ message: Msg; ai_replying: boolean }>("/api/chat/send", { body: { body } });
      arrived(res.message);
      setDraft("");
      if (res.ai_replying) setAiWaiting(Date.now());
    } catch (e) {
      setProblem(message(e));
      refresh();
    } finally {
      setSending(false);
    }
  };

  // A closed chat disappears from both screens. Only Report (and Block) stay, for a week.
  if (!data.open)
    return (
      <ChatShell>
        <div className="pass pass-side pass-in mx-auto mt-4 flex w-full max-w-4xl flex-col lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div className="pass-stub grid place-items-center bg-blush p-6 lg:p-10"><Guard pose="sorry" className="w-44 lg:w-60" /></div>
          <div className="flex flex-col gap-5 p-6 lg:p-10">
            <h1 className="text-3xl font-extrabold text-espresso lg:text-4xl">This line has closed</h1>
            <p className="text-lg text-mocha">{CLOSED[data.closed ?? "they_ended"]} Your next match starts a fresh chat.</p>
            <LinkButton href="/match">Back to matching</LinkButton>
            <div className="border-t-4 border-dashed border-mist pt-4"><Safety name={name} open={false} onDone={refresh} /></div>
          </div>
        </div>
      </ChatShell>
    );

  return (
    <ChatShell>
      <div className="pass pass-side pass-in mt-2 flex flex-1 flex-col lg:grid lg:h-[calc(100dvh-7.5rem)] lg:min-h-[36rem] lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
        {/* The stub: who, the café date and safety. */}
        <aside className="pass-stub flex flex-col gap-5 bg-mint p-5 lg:overflow-x-hidden lg:overflow-y-auto lg:[scrollbar-width:none] lg:p-8">
          <div className="flex items-center gap-4 lg:flex-col lg:items-start">
            <div className="relative size-20 shrink-0 overflow-hidden rounded-2xl border-4 border-white bg-foam shadow lg:size-32">
              {/* eslint-disable-next-line @next/next/no-img-element -- avoids the image optimisation quota (docs/08) */}
              {other.photo ? <img src={other.photo} alt={`${name}'s photo`} className="absolute inset-0 size-full object-cover" /> : <Guard pose="hot" className="m-auto w-full" />}
            </div>
            <div>
              <h1 className="text-3xl font-extrabold text-espresso lg:text-4xl">{name}<span className="font-bold text-mocha">, {other.age}</span></h1>
              {other.is_demo && (
                <p className="mt-1.5 inline-block rounded-full bg-espresso px-3 py-1 text-xs font-bold text-[#ffd27a]">Demo profile · replies written by AI</p>
              )}
            </div>
          </div>
          <DateCard state={booking.data} />
          <div className="mt-auto"><Safety name={name} open onDone={refresh} /></div>
        </aside>

        {/* The line: messages and the composer. */}
        <section className="flex min-h-[28rem] flex-1 flex-col lg:min-h-0" aria-label={`Chat with ${name}`}>
          <div className="flex-1 space-y-3 overflow-y-auto p-5 lg:p-8" aria-live="polite">
            {other.is_demo && (
              <p className="mx-auto max-w-md rounded-xl border-2 border-dashed border-brew/50 bg-peach/40 px-4 py-2 text-center text-sm text-mocha">
                {name} is a demo profile made by Team Cupid 2.0. An AI writes {name}&apos;s replies, so you can try the chat.
              </p>
            )}
            {!messages.length && <Hello name={name} icebreakers={data.open ? data.icebreakers : []} onPick={(t) => setDraft(t)} />}
            {messages.map((m, i) => <Bubble key={m.id} m={m} mine={m.sender_id === myId} last={messages[i + 1]?.sender_id !== m.sender_id} />)}
            {brewing && <Brewing name={name} ai={other.is_demo} />}
            <div ref={end} />
          </div>

          <div className="border-t-4 border-dashed border-mist p-4 lg:px-8 lg:py-5">
            {aiOut ? (
              <p className="text-mocha">That&apos;s all the AI replies for this demo chat. Pick a café to keep the story going.</p>
            ) : (
              <form className="flex items-end gap-3" onSubmit={(e) => { e.preventDefault(); send(); }}>
                <label className="flex-1">
                  <span className="sr-only">Message to {name}</span>
                  <textarea value={draft} onChange={(e) => typing(e.target.value)} maxLength={MAX} rows={1} placeholder={`Write to ${name}…`}
                    onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
                    className="max-h-40 min-h-12 w-full resize-none rounded-2xl border border-steel bg-foam px-4 py-3 text-base text-ink [field-sizing:content] placeholder:text-mocha/70" />
                </label>
                <button type="submit" disabled={sending || !draft.trim()} className="grid size-12 shrink-0 place-items-center rounded-full bg-signal text-white transition-colors hover:bg-[#a5151e] disabled:opacity-40" aria-label="Send">
                  <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h13M13 6l6 6-6 6" /></svg>
                </button>
              </form>
            )}
            {problem && <div className="mt-3"><Alert>{problem}</Alert></div>}
            {<p className="mt-2 text-xs text-mocha">Keep it kind. Don&apos;t share your number or address before you&apos;ve met.</p>}
          </div>
        </section>
      </div>
    </ChatShell>
  );
}

function ChatShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-7xl flex-col px-5 pb-6 lg:px-10">
      <header className="flex min-h-[4.5rem] items-center justify-between py-3">
        <Wordmark />
        <BackButton to="/match" />
      </header>
      {children}
    </main>
  );
}

function Bubble({ m, mine, last }: { m: Msg; mine: boolean; last: boolean }) {
  if (m.kind === "system")
    return (
      <div className="msg-in flex justify-center py-1">
        <p className="max-w-md rounded-lg bg-espresso px-4 py-2 text-center text-sm font-semibold text-[#ffd27a]">
          <span className="mr-2 text-xs tracking-widest text-white/60 uppercase">Platform</span>{m.body}
        </p>
      </div>
    );
  return (
    <div className={`msg-in flex flex-col ${mine ? "items-end" : "items-start"}`}>
      {m.kind === "ai" && <span className="mb-1 ml-1 rounded bg-green/15 px-1.5 text-[0.7rem] font-extrabold tracking-wide text-green">AI</span>}
      <p className={`max-w-[85%] rounded-2xl px-4 py-2.5 whitespace-pre-wrap break-words sm:max-w-[70%] ${mine ? "rounded-br-md bg-signal text-white" : "rounded-bl-md bg-green text-white"}`}>{m.body}</p>
      {last && <time dateTime={m.created_at} className="mt-1 px-1 text-xs text-mocha">{time(m.created_at)}</time>}
    </div>
  );
}

function Hello({ name, icebreakers, onPick }: { name: string; icebreakers: string[]; onPick: (t: string) => void }) {
  return (
    <div className="flex flex-col items-center gap-3 py-6 text-center">
      <Guard pose="match" className="w-36" />
      <p className="text-lg font-bold text-espresso">Your lines have met. Say hello to {name}.</p>
      {icebreakers.length > 0 && (
        <div className="flex max-w-xl flex-col gap-2">
          <p className="text-sm text-mocha">Not sure how to start? Tap one:</p>
          {icebreakers.map((t) => (
            <button key={t} type="button" onClick={() => onPick(t)} className="rounded-xl border-2 border-dashed border-green/40 bg-foam px-4 py-2 text-left text-sm font-semibold text-espresso hover:border-green">{t}</button>
          ))}
        </div>
      )}
    </div>
  );
}

function DateCard({ state }: { state?: BookingState }) {
  const b = state?.booking;
  return (
    <div className="rounded-2xl bg-foam p-4 shadow-sm">
      <p className="text-xs font-bold tracking-widest text-mocha uppercase">Your coffee date</p>
      {!state ? (
        <p className="mt-2 text-sm text-mocha">Checking the timetable…</p>
      ) : !b ? (
        <>
          <p className="mt-1 font-semibold text-espresso">No café picked yet.</p>
          <LinkButton href="/booking" className="mt-3 w-full sm:w-full">Pick a café</LinkButton>
        </>
      ) : (
        <>
          <p className="mt-1 text-lg font-extrabold text-espresso">{b.cafe.name}</p>
          <p className="text-sm text-mocha">{b.cafe.area} · {when(b.starts_at)}</p>
          <p className={`mt-2 text-sm font-bold ${b.status === "confirmed" ? "text-green" : "text-brew-dark"}`}>
            {b.status === "confirmed" ? "Booked" : b.mine ? `Waiting for ${state.other.name} to say yes` : `${state.other.name} suggested this`}
          </p>
          <LinkButton href="/booking" variant="outline" className="mt-3 w-full sm:w-full">{b.status === "proposed" && !b.mine ? "Answer" : "See the date"}</LinkButton>
        </>
      )}
    </div>
  );
}
