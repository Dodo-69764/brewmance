"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Alert, Button, control, Field, LinkButton, Loading, Screen } from "@/components/ui";
import { authMessage, CALLBACK_ERRORS } from "@/lib/auth/messages";
import { RESET_PATH } from "@/lib/auth/next-step";
import { supabaseBrowser } from "@/lib/supabase/client";

function ForgotForm() {
  const [note, setNote] = useState(CALLBACK_ERRORS[useSearchParams().get("error") ?? ""] ?? "");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email")).trim();
    setNote("");
    setBusy(true);
    const { error } = await supabaseBrowser().auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=${RESET_PATH}`,
    });
    setBusy(false);
    if (error) setNote(authMessage(error));
    else setSent(true);
  }

  if (sent)
    return (
      <Screen art="hot" title="Check your email" intro="If there's an account with that address, we've sent a link to reset your password. Open it in this browser.">
        <LinkButton href="/auth" variant="outline" className="mt-auto">Back to sign in</LinkButton>
      </Screen>
    );
  return (
    <Screen title="Reset your password" intro="Enter your email and we'll send you a link.">
      <form onSubmit={submit} className="space-y-5">
        <Field label="Email">
          <input name="email" type="email" required autoComplete="email" className={control} />
        </Field>
        {note && <Alert>{note}</Alert>}
        <Button type="submit" disabled={busy}>{busy ? "Sending…" : "Send reset link"}</Button>
      </form>
      <LinkButton href="/auth" variant="quiet">Back to sign in</LinkButton>
    </Screen>
  );
}

export default function Forgot() {
  return <Suspense fallback={<Loading />}><ForgotForm /></Suspense>;
}
