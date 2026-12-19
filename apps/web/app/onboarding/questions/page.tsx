"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { DidYouKnow } from "@/components/did-you-know";
import { Guard } from "@/components/guard";
import { QuestionInput, SceneInput } from "@/components/question-input";
import { Actions, Alert, Button, Loading, Screen } from "@/components/ui";
import { cleanAnswer, dealOf, limits, narrow, packedItems, type Question, type Scene, sceneChoice, scenesFor, textOf, withDeal } from "@/lib/answers";
import { previousStep } from "@/lib/auth/next-step";
import { deal, dealTab, keepOrDeal } from "@/lib/deal";
import { api, message } from "@/lib/fetcher";
import { useStep } from "@/lib/hooks";
import { guardSays } from "@/lib/says";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Json } from "@/lib/supabase/types";

async function loadQuestions() {
  const supabase = supabaseBrowser();
  const [questions, answers] = await Promise.all([
    supabase.from("question_bank").select("*").eq("active", true).order("sort_order"),
    supabase.from("answers").select("question_id, value"),
  ]);
  if (questions.error || answers.error) throw new Error("We couldn't load the questions.");
  const pools = questions.data as Question[];
  return { pools, hands: Object.fromEntries(pools.map((q) => [q.id, keepOrDeal(q, answers.data.find((a) => a.question_id === q.id)?.value)])) as Record<string, Json> };
}

/** One screen: a question, or one of the briefcase's scenes. */
type Slide = { q: Question; scene?: Scene; scenes?: number; n?: number };

function slidesFor(questions: Question[], valueOf: (q: Question) => Json | undefined): Slide[] {
  return questions.flatMap((q) => {
    if (q.kind !== "briefcase") return [{ q }];
    const scenes = scenesFor(q, valueOf(q));
    return [{ q }, ...scenes.map((scene, i) => ({ q, scene, scenes: scenes.length, n: i + 1 }))];
  });
}

function isAnswered({ q, scene }: Slide, value?: Json) {
  if (scene) return sceneChoice(value, scene.id) !== null;
  if (q.kind !== "briefcase") return cleanAnswer(q, value) !== null;
  const [min, max] = limits(q);
  return packedItems(value).length >= min && packedItems(value).length <= max;
}

export default function QuestionsPage() {
  const { me, error, refetch } = useStep("/onboarding/questions");
  const query = useQuery({ queryKey: ["questions", me?.profile?.id], queryFn: loadQuestions, enabled: !!me, staleTime: Infinity, meta: { private: true } });
  const router = useRouter();
  const client = useQueryClient();
  const [index, setIndex] = useState(0);
  const [edits, setEdits] = useState<Record<string, Json>>({});
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  if (!me?.profile || !query.data) {
    return <Loading error={error ?? query.error} retry={() => (error ? refetch() : query.refetch())} />;
  }
  const { pools, hands } = query.data;
  const valueOf = (item: Question) => edits[item.id] ?? hands[item.id];
  const questions = pools.map((p) => narrow(p, dealOf(valueOf(p))));
  const slides = slidesFor(questions, valueOf);
  const slide = slides[index];
  if (!slide) return <Loading error={new Error("There are no questions yet.")} />;
  const userId = me.profile.id;
  const { q, scene } = slide;
  const value = valueOf(q);
  const hand = dealOf(value);
  const change = (v: Json) => setEdits({ ...edits, [q.id]: withDeal(v, hand) });
  const pool = pools.find((p) => p.id === q.id)!;
  const dealAgain = (tab?: string) => setEdits({ ...edits, [q.id]: tab ? withDeal(value!, dealTab(pool, hand, tab)) : withDeal({}, deal(pool)) });
  const last = index === slides.length - 1;
  const earlier = me.signup_open ? previousStep("/onboarding/questions", me.profile.is_judge) : "/me";
  const back = index > 0 ? () => setIndex(index - 1) : earlier;

  async function save() {
    setBusy(true);
    setProblem("");
    try {
      const { error } = await supabaseBrowser()
        .from("answers")
        .upsert({ user_id: userId, question_id: q.id, value: value!, answered_at: new Date().toISOString() });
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
      <main className="mx-auto flex min-h-dvh max-w-2xl flex-col items-center justify-center px-5 text-center" role="status">
        <Guard pose="brewing" className="w-80 lg:w-[28rem]" />
        <h1 className="mt-4 text-4xl font-extrabold lg:text-6xl tracking-tight text-espresso">Reading your vibe…</h1>
        <p className="mt-2 text-lg text-mocha">Good coffee takes a moment. It usually takes a few seconds, but can take up to a minute.</p>
        <DidYouKnow screen="Reading your vibe" className="mt-8" />
      </main>
    );
  }

  return (
    <Screen
      step="Questions"
      back={back}
      fact={!scene}
      alone={q.kind === "flags"}
      title={scene ? scene.text : q.prompt}
      intro={`Question ${questions.indexOf(q) + 1} of ${questions.length}${scene ? `. Scene ${slide.n} of ${slide.scenes}: pick something you packed.` : ""}`}
      says={guardSays(q, hand, { scene: scene?.id, last: q.kind === "briefcase" ? packedItems(value).at(-1) : q.kind === "coins" ? textOf(value, "last") : undefined })}
    >
      {scene ? <SceneInput q={q} scene={scene} value={value} onChange={change} /> : <QuestionInput key={q.id} q={q} value={value} onChange={change} onDeal={dealAgain} />}
      {problem && <Alert>{problem}</Alert>}
      <Actions>
        <Button onClick={save} disabled={busy || !isAnswered(slide, value)}>{busy ? "Saving…" : last ? "Finish" : "Next"}</Button>
      </Actions>
    </Screen>
  );
}
