"use client";

import { useQuery } from "@tanstack/react-query";
import { notFound } from "next/navigation";
import { BrainView } from "@/components/match/brain";
import { Loading, Wordmark } from "@/components/ui";
import { api } from "@/lib/fetcher";
import type { Breakdown } from "@/lib/matching/breakdown";
import type { Reveal } from "@/lib/matching/reveal";

// Judges only. proxy.ts answers everyone else with a 404 before this page loads, and /api/match/brain checks again.
export default function Brain() {
  const q = useQuery({ queryKey: ["brain"], queryFn: () => api<{ breakdown: Breakdown; reveal: Reveal | null }>("/api/match/brain"), retry: false, meta: { private: true } });
  if (q.error?.message === "Not found") notFound();
  if (!q.data) return <Loading error={q.error} retry={q.refetch} />;
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[90rem] flex-col gap-4 px-5 py-4 lg:px-8">
      <header className="flex items-center justify-between"><Wordmark /><a href="/match" className="font-bold text-espresso underline-offset-4 hover:underline">Back to my match</a></header>
      <BrainView {...q.data} />
    </main>
  );
}
