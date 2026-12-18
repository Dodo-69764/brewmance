"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { api, type Me } from "./fetcher";
import { supabaseBrowser } from "./supabase/client";

export const useMe = () =>
  useQuery({ queryKey: ["me"], queryFn: () => api<Me>("/api/me"), staleTime: Infinity });

export const useCities = () =>
  useQuery({
    queryKey: ["cities"],
    queryFn: () => api<{ id: number; name: string }[]>("/api/cities"),
    staleTime: Infinity,
  });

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
