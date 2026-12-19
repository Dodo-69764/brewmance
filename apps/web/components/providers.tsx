"use client";

import { createSyncStoragePersister } from "@tanstack/query-sync-storage-persister";
import { defaultShouldDehydrateQuery, QueryClient } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { useEffect, useState } from "react";
import { CACHE_KEY, CACHE_USER_KEY, storage } from "@/lib/cache";
import { supabaseBrowser } from "@/lib/supabase/client";
import pkg from "@/package.json";

/** Drops saved data whenever the signed-in person changes, including after an expired session. */
function useClearOnUserChange(client: QueryClient, restored: boolean) {
  useEffect(() => {
    if (!restored) return;
    const { data } = supabaseBrowser().auth.onAuthStateChange((_event, session) => {
      const user = session?.user.id ?? "";
      if (user === (storage.getItem(CACHE_USER_KEY) ?? "")) return;
      storage.setItem(CACHE_USER_KEY, user);
      // Requests already running use the new session, so leave those alone.
      client.resetQueries({ predicate: (q) => q.state.fetchStatus === "idle" });
    });
    return () => data.subscription.unsubscribe();
  }, [client, restored]);
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 5 * 60_000, gcTime: 24 * 60 * 60_000, retry: 1, refetchOnWindowFocus: false },
        },
      }),
  );
  const [persister] = useState(() =>
    createSyncStoragePersister({
      key: CACHE_KEY,
      storage: typeof window === "undefined" ? undefined : storage,
    }),
  );
  const [restored, setRestored] = useState(false);
  useClearOnUserChange(client, restored);
  return (
    <PersistQueryClientProvider client={client} persistOptions={{ persister, buster: `${pkg.version}-2`, dehydrateOptions: { shouldDehydrateQuery: (q) => defaultShouldDehydrateQuery(q) && !q.meta?.private } }} onSuccess={() => setRestored(true)}>
      {children}
    </PersistQueryClientProvider>
  );
}
