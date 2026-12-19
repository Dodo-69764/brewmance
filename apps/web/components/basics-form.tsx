"use client";

import { useState } from "react";
import { basicsSchema, type Basics } from "@/lib/basics";
import { message } from "@/lib/fetcher";
import { useCities } from "@/lib/hooks";
import { TermsCheckbox } from "./terms-checkbox";
import { Alert, Button, control, Field } from "./ui";

/** Shared by normal sign-up and the judge pass. */
export function BasicsForm({ submitLabel, onSubmit, askTerms, saved, note, children }: {
  submitLabel: string;
  onSubmit: (basics: Basics, form: FormData) => Promise<void>;
  /** Judges and Google sign-ups haven't ticked the box on the sign-up form. */
  askTerms: boolean;
  /** Fills the form in again when someone goes back to it. */
  saved?: Basics | null;
  note?: string;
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
    } finally {
      setBusy(false); // this screen stays in memory, and people can come back to it
    }
  }

  const select = (name: "gender" | "seeking", label: string, options: [string, string][]) => (
    <Field label={label} error={errors[name]}>
      <select name={name} defaultValue={saved?.[name] ?? ""} className={control}>
        <option value="" disabled>Choose one</option>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </Field>
  );

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      {children}
      <Field label="First name" error={errors.display_name}>
        <input name="display_name" defaultValue={saved?.display_name} autoComplete="given-name" maxLength={40} className={control} />
      </Field>
      <Field label="Date of birth" error={errors.claimed_dob} hint="You must be 18 or over.">
        <input name="claimed_dob" type="date" defaultValue={saved?.claimed_dob} autoComplete="bday" className={control} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        {select("gender", "I am a", [["female", "Woman"], ["male", "Man"]])}
        {select("seeking", "Looking for", [["female", "Women"], ["male", "Men"]])}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Their age, from" error={errors.pref_age_min}>
          <input name="pref_age_min" type="number" inputMode="numeric" min={18} max={99} defaultValue={saved?.pref_age_min ?? 18} className={control} />
        </Field>
        <Field label="To" error={errors.pref_age_max}>
          <input name="pref_age_max" type="number" inputMode="numeric" min={18} max={99} defaultValue={saved?.pref_age_max ?? 40} className={control} />
        </Field>
      </div>
      <Field label="City" error={errors.city_id ?? (cities.error ? message(cities.error) : undefined)}>
        <select name="city_id" defaultValue={saved?.city_id ?? ""} key={cities.data ? "ready" : "loading"} className={control}>
          <option value="" disabled>{cities.data ? "Choose your city" : "Loading cities…"}</option>
          {cities.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </Field>
      <p className="rounded-lg bg-mist/50 px-4 py-3 text-sm">
        {note ?? "You can change these until you finish signing up. After that, your date of birth, gender, who you're looking for and city are locked."}
      </p>
      {askTerms && <TermsCheckbox />}
      {failure && <Alert>{failure}</Alert>}
      <Button type="submit" disabled={busy || !cities.data}>{busy ? "Saving…" : submitLabel}</Button>
    </form>
  );
}
