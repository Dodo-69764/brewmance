"use client";

import { useEffect, useState } from "react";
import { PasswordField } from "@/components/password-field";
import { Alert, Button, LinkButton, Loading, Screen } from "@/components/ui";
import { authMessage } from "@/lib/auth/messages";
import { useGoNext } from "@/lib/hooks";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function Reset() {
  const [allowed, setAllowed] = useState<boolean>();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const goNext = useGoNext();

  useEffect(() => {
    supabaseBrowser().auth.getSession()
      .then(({ data }) => setAllowed(!!data.session && !data.session.user.is_anonymous));
  }, []);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formElement = e.currentTarget;
    const password = String(new FormData(formElement).get("password"));
    setNote("");
    setBusy(true);
    try {
      const { error } = await supabaseBrowser().auth.updateUser({ password });
      if (error) throw error;
      formElement.reset();
      await goNext();
      setBusy(false);
    } catch (err) {
      setNote(authMessage(err));
      setBusy(false);
    }
  }

  if (allowed === undefined) return <Loading />;
  if (!allowed)
    return (
      <Screen title="This link has expired" intro="Ask for a new link to reset your password.">
        <LinkButton href="/auth/forgot">Get a new link</LinkButton>
      </Screen>
    );
  return (
    <Screen title="Choose a new password">
      <form onSubmit={submit} className="space-y-5">
        <PasswordField label="New password" isNew />
        {note && <Alert>{note}</Alert>}
        <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save password"}</Button>
      </form>
    </Screen>
  );
}
