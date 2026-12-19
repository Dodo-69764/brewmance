"use client";

import { useState } from "react";
import { basicsSchema, type Basics } from "@/lib/basics";
import { message } from "@/lib/fetcher";
import { useCities } from "@/lib/hooks";
import { TermsCheckbox } from "./terms-checkbox";
import { Alert, Button, control, Field } from "./ui";

/** Shared by normal sign-up and the judge pass. */
export function BasicsForm({ submitLabel, onSubmit, askTerms, children }: {
  submitLabel: string;
  onSubmit: (basics: Basics, form: FormData) => Promise<void>;
  /** Judges and Google sign-ups haven't ticked the box on the sign-up form. */
  askTerms: boolean;
  children?: React.ReactNode;
}) {
  const cities = useCities();
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const parsed = basicsSchema.safeParse(Object.fromEntries(form));
    setFailure("");
    if (askTerms && !form.get("terms")) {
      setFailure("Please confirm that you're 18 or older and agree to the Terms.");
      return;
    }
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const i of parsed.error.issues) next[String(i.path[0])] ??= i.message;
      setErrors(next);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      await onSubmit(parsed.data, form);
    } catch (err) {
      setFailure(message(err));
      setBusy(false);
    }
  }

  const select = (name: string, label: string, options: [string, string][]) => (
    <Field label={label} error={errors[name]}>
      <select name={name} defaultValue="" className={control}>
        <option value="" disabled>Choose one</option>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </Field>
  );

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      {children}
      <Field label="First name" error={errors.display_name}>
        <input name="display_name" autoComplete="given-name" maxLength={40} className={control} />
      </Field>
      <Field label="Date of birth" error={errors.claimed_dob} hint="You must be 18 or over.">
        <input name="claimed_dob" type="date" autoComplete="bday" className={control} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        {select("gender", "I am a", [["female", "Woman"], ["male", "Man"]])}
        {select("seeking", "Looking for", [["female", "Women"], ["male", "Men"]])}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Their age, from" error={errors.pref_age_min}>
          <input name="pref_age_min" type="number" inputMode="numeric" min={18} max={99} defaultValue={18} className={control} />
        </Field>
        <Field label="To" error={errors.pref_age_max}>
          <input name="pref_age_max" type="number" inputMode="numeric" min={18} max={99} defaultValue={40} className={control} />
        </Field>
      </div>
      <Field label="City" error={errors.city_id ?? (cities.error ? message(cities.error) : undefined)}>
        <select name="city_id" defaultValue="" key={cities.data ? "ready" : "loading"} className={control}>
          <option value="" disabled>{cities.data ? "Choose your city" : "Loading cities…"}</option>
          {cities.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </Field>
      <p className="rounded-lg bg-mist/50 px-4 py-3 text-sm">
        Check these carefully. Your date of birth, gender, who you&apos;re looking for and city can&apos;t be changed later.
      </p>
      {askTerms && <TermsCheckbox />}
      {failure && <Alert>{failure}</Alert>}
      <Button type="submit" disabled={busy}>{busy ? "Saving…" : submitLabel}</Button>
    </form>
  );
}
