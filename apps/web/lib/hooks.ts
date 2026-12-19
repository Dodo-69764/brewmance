"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { api, type Me, type Vibe } from "./fetcher";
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

export const useMe = () =>
  useHydrated(useQuery({ queryKey: ["me"], queryFn: () => api<Me>("/api/me"), staleTime: Infinity }));

export const useCities = () =>
  useHydrated(
    useQuery({
      queryKey: ["cities"],
      queryFn: () => api<{ id: number; name: string }[]>("/api/cities"),
      staleTime: Infinity,
    }),
  );

/** Refetches my state, then goes wherever the server says is next. */
export function useGoNext() {
  const client = useQueryClient();
  const router = useRouter();
  return async () => {
    const me = await client.fetchQuery({
      queryKey: ["me"],
      queryFn: () => api<Me>("/api/me"),
      staleTime: 0,
    });
    router.replace(me.next);
  };
}

/** Sends people to their real step if they open a screen they can't use yet (or any more). */
export function useStep(...allowed: string[]) {
  const me = useMe();
  const router = useRouter();
  const ok = !!me.data && allowed.includes(me.data.next);
  const target = me.data && !ok ? me.data.next : null;
  useEffect(() => {
    if (target) router.replace(target);
  }, [target, router]);
  return { me: ok ? me.data : undefined, error: me.error, refetch: me.refetch };
}

export function useSignOut() {
  const client = useQueryClient();
  const router = useRouter();
  return async () => {
    await supabaseBrowser().auth.signOut();
    client.clear(); // the cache is saved on this device
    router.replace("/");
  };
}

/** My saved vibe profile, or null before the questions are done. Reading it never calls Gemma. */
export const usePersonality = (userId?: string) =>
  useQuery({
    queryKey: ["personality", userId],
    enabled: !!userId,
    staleTime: Infinity,
    queryFn: async (): Promise<Vibe | null> => {
      const { data, error } = await supabaseBrowser()
        .from("personalities").select("summary, traits").eq("user_id", userId!).maybeSingle();
      if (error) throw new Error("We couldn't load your vibe profile.");
      const points = (data?.traits as { talking_points?: string[] } | undefined)?.talking_points;
      return data && { summary: data.summary, talking_points: points ?? [] };
    },
  });
