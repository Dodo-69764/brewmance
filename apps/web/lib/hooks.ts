"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { canGoBackTo, destination } from "./auth/next-step";
import { CACHE_KEY, storage } from "./cache";
import type { Details } from "./details";
import { api, type Me, type Vibe } from "./fetcher";
import { type Battery, socialType } from "./social";
import { supabaseBrowser } from "./supabase/client";

const noStore = () => () => {};
/**
 * The saved cache can load before React has hydrated a page, and showing it then
 * would not match the server's HTML. Holds the data back for that first render.
 */
function useHydrated<T extends { data: unknown }>(query: T): T {
  const hydrated = useSyncExternalStore(noStore, () => true, () => false);
  return hydrated ? query : { ...query, data: undefined };
}

/** Shows the saved copy at once, and checks it once per page load: it's saved a second late, so it can be a step behind. */
export const useMe = () =>
  useHydrated(useQuery({ queryKey: ["me"], queryFn: () => api<Me>("/api/me"), staleTime: (q) => (q.state.dataUpdatedAt < performance.timeOrigin ? 0 : Infinity) }));

export const useCities = () =>
  useHydrated(
    useQuery({
      queryKey: ["cities"],
      queryFn: () => api<{ id: number; name: string }[]>("/api/cities"),
      staleTime: Infinity,
    }),
  );

/** My own details. They include my religion, so they're never saved on the device. */
export const useDetails = (userId?: string) =>
  useQuery({
    queryKey: ["details", userId],
    queryFn: () => api<Details | null>("/api/details"),
    enabled: !!userId,
    staleTime: 0,
    refetchOnReconnect: false, // a late refresh would replace what's being typed
    meta: { private: true },
  });

/** Refetches my state, then goes to the page they asked for, or the step they are on. */
export function useGoNext() {
  const client = useQueryClient();
  const router = useRouter();
  return async (wanted?: string | null, { keepHistory = false } = {}) => {
    const me = await client.fetchQuery({
      queryKey: ["me"],
      queryFn: () => api<Me>("/api/me"),
      staleTime: 0,
    });
    // Between sign-up steps, keep the last one in history so the device's own back button works.
    router[keepHistory ? "push" : "replace"](destination(me.next, wanted));
  };
}

/** Sends people to their real step if they open a screen they can't use yet (or any more). */
export function useStep(...allowed: string[]) {
  const me = useMe();
  const router = useRouter();
  const ok = !!me.data && (allowed.includes(me.data.next) || canGoBackTo(allowed[0], me.data));
  const target = me.data && !ok ? me.data.next : null;
  const { dataUpdatedAt, refetch } = me;
  useEffect(() => {
    if (!target) return;
    // A copy saved before this page loaded can be a step behind, so check before sending anyone back.
    if (dataUpdatedAt < performance.timeOrigin) refetch();
    else router.replace(target);
  }, [target, router, dataUpdatedAt, refetch]);
  return { me: ok ? me.data : undefined, error: me.error, refetch: me.refetch };
}

/** Who is signed in on this browser, if anybody. For menus only: the server checks every request itself. */
export function useSession() {
  const [session, setSession] = useState<{ judge: boolean } | null>(null);
  useEffect(() => {
    const { data } = supabaseBrowser().auth.onAuthStateChange((_event, s) => setSession(s && { judge: !!s.user.is_anonymous }));
    return () => data.subscription.unsubscribe();
  }, []);
  return session;
}

export function useSignOut(to = "/") {
  const client = useQueryClient();
  return async () => {
    await supabaseBrowser().auth.signOut();
    client.clear();
    storage.removeItem(CACHE_KEY); // the saver runs about a second later, so remove it now
    // A full load also drops screens and form values Next.js keeps in memory.
    window.location.assign(to);
  };
}

/** My saved vibe profile, or null before the questions are done. Reading it never calls the AI. */
export const usePersonality = (userId?: string) =>
  useQuery({
    queryKey: ["personality", userId, 7], // bump when the shape of Vibe changes, because browsers save a copy
    enabled: !!userId,
    staleTime: (q) => (q.state.data?.ready ? Infinity : 0), // an unfinished copy saved by the browser must not stick
    queryFn: async (): Promise<Vibe | null> => {
      const { data, error } = await supabaseBrowser()
        .from("personalities").select("summary, traits, llm_model").eq("user_id", userId!).maybeSingle();
      if (error) throw new Error("We couldn't load your vibe profile.");
      const traits = (data?.traits ?? {}) as { title?: string; order?: string; talking_points?: string[]; social_energy?: number | null; social_type?: string | null; personality_type?: { chosen: string } | null; battery?: Battery | null; intro?: { notes: { topic: string; text: string }[] } | null };
      const energy = traits.social_energy ?? null;
      return data && { ready: data.llm_model !== "template", title: traits.title ?? "", order: traits.order ?? "", summary: data.summary, social_energy: energy, social_type: socialType(traits.social_type, energy), personality_type: traits.personality_type?.chosen ?? null, battery: traits.battery ?? null, intro: traits.intro?.notes ?? [], talking_points: traits.talking_points ?? [] };
    },
  });
