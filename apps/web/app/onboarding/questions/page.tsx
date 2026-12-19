"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Guard } from "@/components/guard";
import { Alert, Button, control, Loading, Screen } from "@/components/ui";
import { MAX_TEXT } from "@/lib/answers";
import { previousStep } from "@/lib/auth/next-step";
import { api, message } from "@/lib/fetcher";
import { useStep } from "@/lib/hooks";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Database, Json } from "@/lib/supabase/types";

type Question = Database["public"]["Tables"]["question_bank"]["Row"];
type Option = { id: string; label: string; emoji?: string };

async function loadQuestions() {
  const supabase = supabaseBrowser();
  const [questions, answers] = await Promise.all([
    supabase.from("question_bank").select("*").eq("active", true).order("sort_order"),
    supabase.from("answers").select("question_id, value"),
  ]);
  if (questions.error || answers.error) throw new Error("We couldn't load the questions.");
  return {
    questions: questions.data as Question[],
    saved: Object.fromEntries(answers.data.map((a) => [a.question_id, a.value])) as Record<string, Json>,
  };
}

const limits = (q: Question) =>
  q.kind === "pick_one" ? [1, 1] : [q.min_picks ?? 1, q.max_picks ?? Infinity];
const textOf = (v?: Json) => (v as { text?: string } | undefined)?.text ?? "";

function isAnswered(q: Question, value?: Json) {
  if (q.kind === "free_text") return textOf(value).trim() !== "";
  const [min, max] = limits(q);
  return Array.isArray(value) && value.length >= min && value.length <= max;
}

/** Renders whatever is in question_bank, so new questions need no code changes. */
function QuestionInput({ q, value, onChange }: { q: Question; value?: Json; onChange: (v: Json) => void }) {
  if (q.kind === "free_text") {
    return <textarea aria-label={q.prompt} rows={5} maxLength={MAX_TEXT} value={textOf(value)} onChange={(e) => onChange({ text: e.target.value })} className={`${control} py-3`} />;
  }
  const picked = Array.isArray(value) ? (value as string[]) : [];
  const [, max] = limits(q);
  const toggle = (id: string) => {
    if (q.kind === "pick_one") onChange([id]);
    else if (picked.includes(id)) onChange(picked.filter((p) => p !== id));
    else if (picked.length < max) onChange([...picked, id]);
  };
  return (
    <>
      <div role="group" aria-label={q.prompt} className="flex flex-wrap gap-2">
        {((q.options ?? []) as Option[]).map((o) => {
          const on = picked.includes(o.id);
          return (
            <button key={o.id} type="button" aria-pressed={on} disabled={!on && q.kind === "pick_many" && picked.length >= max} onClick={() => toggle(o.id)}
              className={`min-h-11 rounded-lg border px-4 text-base font-semibold transition-colors disabled:opacity-40 ${on ? "border-green bg-green text-white" : "border-steel bg-foam text-ink hover:bg-mist/50"}`}>
              {o.emoji && <span aria-hidden>{o.emoji} </span>}{o.label}
            </button>
          );
        })}
      </div>
      {q.kind === "pick_many" && Number.isFinite(max) && <p className="text-sm text-mocha">{picked.length} of {max} picked</p>}
    </>
  );
}

export default function QuestionsPage() {
  const { me, error, refetch } = useStep("/onboarding/questions");
  const query = useQuery({ queryKey: ["questions", me?.profile?.id], queryFn: loadQuestions, enabled: !!me });
  const router = useRouter();
  const client = useQueryClient();
  const [index, setIndex] = useState(0);
  const [edits, setEdits] = useState<Record<string, Json>>({});
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  if (!me?.profile || !query.data) {
    return <Loading error={error ?? query.error} retry={() => (error ? refetch() : query.refetch())} />;
  }
  const { questions, saved } = query.data;
  const q = questions[index];
  if (!q) return <Loading error={new Error("There are no questions yet.")} />;
  const userId = me.profile.id;
  const value = edits[q.id] ?? saved[q.id];
  const last = index === questions.length - 1;
  const earlier = me.signup_open ? previousStep("/onboarding/questions", me.profile.is_judge) : "/me";
  const back = index > 0 ? () => setIndex(index - 1) : earlier;

  async function save() {
    setBusy(true);
    setProblem("");
    try {
      const { error } = await supabaseBrowser()
        .from("answers")
        .upsert({ user_id: userId, question_id: q.id, value, answered_at: new Date().toISOString() });
      if (error) throw new Error("We couldn't save that answer. Please try again.");
      if (last) {
        await query.refetch();
        await api("/api/answers/complete", { method: "POST" });
        // "me" too: sign-up is now finished, so the earlier steps are locked.
        await Promise.all(["personality", "me"].map((key) => client.invalidateQueries({ queryKey: [key], refetchType: "all" })));
        router.push("/me");
      } else setIndex(index + 1);
    } catch (e) {
      setProblem(message(e));
    } finally {
      setBusy(false);
    }
  }

  if (busy && last) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-5 text-center" role="status">
        <Guard pose="brewing" className="w-80" />
        <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-espresso">Reading your vibe…</h1>
        <p className="mt-2 text-lg text-mocha">Good coffee takes a moment. This can take up to a minute.</p>
      </main>
    );
  }

  return (
    <Screen step={4} back={back} title={q.prompt} intro={`Question ${index + 1} of ${questions.length}`}>
      <QuestionInput key={q.id} q={q} value={value} onChange={(v) => setEdits({ ...edits, [q.id]: v })} />
      {problem && <Alert>{problem}</Alert>}
      <div className="mt-auto space-y-3">
        <Button onClick={save} disabled={busy || !isAnswered(q, value)}>{busy ? "Saving…" : last ? "Finish" : "Next"}</Button>
      </div>
    </Screen>
  );
}
