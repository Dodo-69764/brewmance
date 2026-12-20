"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Departing } from "@/components/match/departing";
import { RevealView } from "@/components/match/reveal-view";
import type { MatchState } from "@/components/match/types";
import { Actions, Button, LinkButton, Loading, Screen, Wordmark } from "@/components/ui";
import { api } from "@/lib/fetcher";
import { useStep } from "@/lib/hooks";

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { weekday: "long", hour: "numeric", minute: "2-digit" });

export default function Match() {
  const { me, error, refetch } = useStep("/match", "/onboarding/questions");
  // Another person's details: never saved on the device.
  const state = useQuery({ queryKey: ["match"], queryFn: () => api<MatchState>("/api/match"), enabled: !!me, staleTime: 0, meta: { private: true } });
  const [running, setRunning] = useState(false);
  if (!me || !state.data) return <Loading error={error ?? state.error} retry={me ? state.refetch : refetch} />;
  const { match, run, cooling, cooldown_until, is_judge } = state.data;
  const done = () => { state.refetch().then(() => setRunning(false)); };

  // A run still going (another tab, or a refresh mid-run) is picked up where it was.
  const midRun = !match && run?.live;
  if (running || midRun)
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-7xl flex-col px-5 pb-8 lg:px-10 lg:pb-12">
        <header className="flex min-h-[4.5rem] items-center py-3"><Wordmark /></header>
        <Departing onDone={done} />
      </main>
    );

  if (match)
    return (
      <Screen layout="wide" art="match" says={match.status === "proposed" && !match.mine ? "All aboard!" : undefined} title={`Meet ${match.other.name}`} intro={match.reveal ? "Your match is on the platform. Take a look, then decide." : "Your match card is still being written. It'll be here in a moment."}>
        <RevealView match={match} isJudge={is_judge} onChange={() => state.refetch()} />
      </Screen>
    );

  if (cooling && cooldown_until)
    return (
      <Screen art="drinking" title="A short break" intro={`Your next match train leaves ${when(cooldown_until)}. Until then, enjoy a slow coffee.`}>
        <Actions><LinkButton href="/me" variant="outline">See my profile</LinkButton></Actions>
      </Screen>
    );

  const start = <Button onClick={() => setRunning(true)}>{run?.step === "waiting" ? "Look again" : "Find my match"}</Button>;
  if (run?.step === "waiting")
    return (
      <Screen art="looking" title="Nobody fits just yet" intro="We checked every carriage and nobody fits well enough yet. You're on the waiting list, and new people join every day. Look again any time.">
        <Actions>{start}<LinkButton href="/me" variant="outline">See my profile</LinkButton></Actions>
      </Screen>
    );

  return (
    <Screen art="hot" title="Ready to find your match?" intro="We check every carriage for people who fit you both ways, compare your weeks, and then the AI picks one person for a first coffee. It takes about a minute.">
      <Actions>{start}<LinkButton href="/me" variant="outline">See my profile</LinkButton></Actions>
    </Screen>
  );
}
