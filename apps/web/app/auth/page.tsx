"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { PasswordField } from "@/components/password-field";
import { TermsCheckbox } from "@/components/terms-checkbox";
import { Actions, Alert, Button, control, Field, LinkButton, Loading, Screen } from "@/components/ui";
import { authMessage, CALLBACK_ERRORS } from "@/lib/auth/messages";
import { safeNext } from "@/lib/auth/next-step";
import { useGoNext, useSession, useSignOut } from "@/lib/hooks";
import { supabaseBrowser } from "@/lib/supabase/client";

const googleEnabled = process.env.NEXT_PUBLIC_GOOGLE_AUTH === "true";

const Divider = () => (
  <div className="flex items-center gap-3 text-sm text-mocha before:h-px before:flex-1 before:bg-mist after:h-px after:flex-1 after:bg-mist">or</div>
);

function JudgeNotice() {
  const signOut = useSignOut("/auth");
  return (
    <Screen art="hot" title="You're using a judge pass" intro="To try it as a normal user, leave the judge pass first and create an account. You won't be able to get back to this judge profile.">
      <Actions>
        <LinkButton href="/start">Continue as a judge</LinkButton>
        <Button variant="outline" onClick={signOut}>Leave and create an account</Button>
      </Actions>
    </Screen>
  );
}

function AuthForm() {
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [note, setNote] = useState(CALLBACK_ERRORS[params.get("error") ?? ""] ?? "");
  const [busy, setBusy] = useState(false);
  const session = useSession();
  const goNext = useGoNext();
  // The address holds the tab, so links can open either one and Next.js can't bring back an old choice.
  const mode = params.get("mode") ?? (next ? "signin" : "signup");
  const signup = mode !== "signin";
  const setMode = (m: string) => {
    const query = new URLSearchParams(params);
    query.set("mode", m);
    window.history.replaceState(null, "", `/auth?${query}`);
  };

  // Someone who's already signed in goes on to their next step. If that session has ended, they get the form.
  const signedIn = !!session && !session.judge;
  const failed = params.has("error");
  useEffect(() => {
    if (signedIn && !busy && !failed) goNext(next).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the session changes; signing in below moves on by itself
  }, [signedIn]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formElement = e.currentTarget;
    const form = new FormData(formElement);
    const creds = { email: String(form.get("email")).trim(), password: String(form.get("password")) };
    setNote("");
    setBusy(true);
    try {
      const { auth } = supabaseBrowser();
      const { data, error } = signup
        ? await auth.signUp({ ...creds, options: { data: { terms_accepted_at: new Date().toISOString() } } })
        : await auth.signInWithPassword(creds);
      if (error) throw error;
      if (!data.session) {
        setNote("Check your email for a confirmation link, then sign in.");
        setBusy(false);
        return;
      }
      formElement.reset(); // Next.js keeps this screen in memory after leaving it
      await goNext(next);
      setBusy(false);
    } catch (err) {
      setNote(authMessage(err));
      setBusy(false);
    }
  }

  async function google() {
    setNote("");
    setBusy(true);
    const callback = new URL("/auth/callback", window.location.origin);
    if (next) callback.searchParams.set("next", next);
    const { error } = await supabaseBrowser().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: callback.href, queryParams: { prompt: "select_account" } },
    });
    if (error) {
      setNote(authMessage(error));
      setBusy(false);
    }
  }

  if (session?.judge) return <JudgeNotice />;
  return (
    <Screen back="/" fact title={signup ? "Create your account" : "Welcome back"}>
      {googleEnabled && (
        <>
          <Button variant="outline" onClick={google} disabled={busy}>
            <svg aria-hidden viewBox="0 0 48 48" className="size-5">
              <path fill="#EA4335" d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.9 2.4 30.5 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.4 13.7 17.7 9.5 24 9.5z" />
              <path fill="#4285F4" d="M47 24.6c0-1.6-.2-3.1-.4-4.6H24v9h12.9c-.6 3-2.3 5.5-4.8 7.2l7.7 6C44.4 38 47 31.8 47 24.6z" />
              <path fill="#FBBC05" d="M10.5 28.6c-.5-1.5-.8-3-.8-4.6s.3-3.1.8-4.6l-8-6.2C.9 16.5 0 20.1 0 24s.9 7.5 2.6 10.8l7.9-6.2z" />
              <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.2C6.5 42.6 14.6 48 24 48z" />
            </svg>
            Continue with Google
          </Button>
          <Divider />
        </>
      )}
      <div className="grid grid-cols-2 rounded-lg bg-mist/60 p-1" role="group" aria-label="Sign up or sign in">
        {(["signup", "signin"] as const).map((m) => (
          <button key={m} type="button" aria-pressed={signup === (m === "signup")} onClick={() => { setMode(m); setNote(""); }}
            className={`min-h-11 rounded-md text-sm font-bold ${signup === (m === "signup") ? "bg-espresso text-white" : "text-mocha"}`}>
            {m === "signup" ? "Sign up" : "Sign in"}
          </button>
        ))}
      </div>
      <form onSubmit={submit} className="space-y-5">
        <Field label="Email">
          <input name="email" type="email" required autoComplete="email" className={control} />
        </Field>
        <PasswordField isNew={signup} />
        {signup && <TermsCheckbox />}
        {note && <Alert>{note}</Alert>}
        <Button type="submit" disabled={busy}>{busy ? "One moment…" : signup ? "Create account" : "Sign in"}</Button>
      </form>
      {!signup && <LinkButton href="/auth/forgot" variant="quiet">Forgot password?</LinkButton>}
      <LinkButton href="/judge" variant="quiet" className="mt-auto lg:mt-0">I have a judge pass</LinkButton>
    </Screen>
  );
}

export default function Auth() {
  return <Suspense fallback={<Loading />}><AuthForm /></Suspense>;
}
