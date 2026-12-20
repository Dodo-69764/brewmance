"use client";

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { api, message } from "@/lib/fetcher";
import { useSignOut } from "@/lib/hooks";
import { Alert, Button } from "./ui";

/** Asks once more before deleting, on the page itself. */
export function DeleteProfile() {
  const [sure, setSure] = useState(false);
  const signOut = useSignOut();
  const remove = useMutation({ mutationFn: () => api("/api/me", { method: "DELETE" }), onSuccess: signOut });
  const busy = remove.isPending || remove.isSuccess;
  if (!sure) return <Button variant="quiet" className="text-signal" onClick={() => setSure(true)}>Delete my profile</Button>;
  return (
    <section role="group" aria-labelledby="delete-title" className="pass space-y-4 p-5 lg:p-7">
      <h2 id="delete-title" className="text-2xl font-extrabold tracking-tight text-espresso">Delete your profile for good?</h2>
      <p>This removes your account, photos, answers, vibe profile and matches. It can&apos;t be undone.</p>
      {remove.error && <Alert>{message(remove.error)}</Alert>}
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button onClick={() => remove.mutate()} disabled={busy}>{busy ? "Deleting…" : "Yes, delete everything"}</Button>
        <Button variant="outline" onClick={() => setSure(false)} disabled={busy} autoFocus>Keep my profile</Button>
      </div>
    </section>
  );
}
