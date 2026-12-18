"use client";

import { createSyncStoragePersister } from "@tanstack/query-sync-storage-persister";
import { QueryClient } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { useState } from "react";
import pkg from "@/package.json";

/** localStorage can throw (private mode, quota), so every access is guarded. */
const storage = {
  getItem: (k: string) => {
    try {
      return window.localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  setItem: (k: string, v: string) => {
    try {
      window.localStorage.setItem(k, v);
    } catch {}
  },
  removeItem: (k: string) => {
    try {
      window.localStorage.removeItem(k);
    } catch {}
  },
};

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
      key: "brewmance-cache",
      storage: typeof window === "undefined" ? undefined : storage,
    }),
  );
  return (
    <PersistQueryClientProvider client={client} persistOptions={{ persister, buster: pkg.version }}>
      {children}
    </PersistQueryClientProvider>
  );
}
