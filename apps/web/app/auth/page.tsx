"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Alert, Button, control, Field, Screen } from "@/components/ui";
import { message } from "@/lib/fetcher";
import { useGoNext } from "@/lib/hooks";
import { supabaseBrowser } from "@/lib/supabase/client";

const googleEnabled = process.env.NEXT_PUBLIC_GOOGLE_AUTH === "true";

export default function Auth() {
  const [mode, setMode] = useState<"signup" | "signin">("signup");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const client = useQueryClient();
  const goNext = useGoNext();
  const signup = mode === "signup";

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const creds = { email: String(form.get("email")).trim(), password: String(form.get("password")) };
    setNote("");
    setBusy(true);
    try {
      const { auth } = supabaseBrowser();
      const { data, error } = signup ? await auth.signUp(creds) : await auth.signInWithPassword(creds);
      if (error) throw error;
      if (!data.session) {
        setNote("Check your email for a confirmation link, then sign in.");
        setBusy(false);
        return;
      }
      client.clear(); // drop anything cached for a previous account
      await goNext();
    } catch (err) {
      setNote(message(err));
      setBusy(false);
    }
  }

  async function google() {
    const { error } = await supabaseBrowser().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) setNote(error.message);
  }

  return (
    <Screen title={signup ? "Create your account" : "Welcome back"}>
      {googleEnabled && <Button variant="outline" onClick={google}>Continue with Google</Button>}
      <form onSubmit={submit} className="space-y-5">
        <Field label="Email">
          <input name="email" type="email" required autoComplete="email" className={control} />
        </Field>
        <Field label="Password" hint={signup ? "At least 8 characters." : undefined}>
          <input name="password" type="password" required minLength={signup ? 8 : undefined} autoComplete={signup ? "new-password" : "current-password"} className={control} />
        </Field>
        {note && <Alert>{note}</Alert>}
        <Button type="submit" disabled={busy}>{busy ? "One moment…" : signup ? "Create account" : "Sign in"}</Button>
      </form>
      <Button variant="quiet" onClick={() => { setMode(signup ? "signin" : "signup"); setNote(""); }}>
        {signup ? "I already have an account" : "I need an account"}
      </Button>
    </Screen>
  );
}
