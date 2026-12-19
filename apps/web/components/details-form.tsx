"use client";

import { useState } from "react";
import {
  canRequireReligion, type Details, detailsSchema, EDUCATION, GOALS, HEIGHTS, LANGUAGES, type MustHave, RELIGIONS,
} from "@/lib/details";
import { message } from "@/lib/fetcher";
import { Alert, Button, control, Field } from "./ui";

/** Short labels for the narrow range boxes. */
const FEET = HEIGHTS.map(([cm, label]) => [cm, label.split(" ")[0]] as const);
type SelectName = "height_cm" | "education" | "religion" | "goal" | "pref_height_min" | "pref_height_max";

/** The hard connection points. Each one can be marked as something a match must have. */
export function DetailsForm({ saved, onSubmit }: { saved?: Details | null; onSubmit: (d: Details) => Promise<void> }) {
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const [must, setMust] = useState<MustHave[]>(saved?.must_haves ?? []);
  const [religion, setReligion] = useState<string | undefined>(saved?.religion);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const parsed = detailsSchema.safeParse({ ...Object.fromEntries(form), languages: form.getAll("languages"), must_haves: must });
    setFailure("");
    setErrors({});
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const i of parsed.error.issues) next[String(i.path[0])] ??= i.message;
      setErrors(next);
      setFailure("Please check the answers marked in red.");
      return;
    }
    setBusy(true);
    try {
      await onSubmit(parsed.data);
    } catch (err) {
      setFailure(message(err));
    } finally {
      setBusy(false); // this screen stays in memory, and people can come back to it
    }
  }

  const select = (name: SelectName, label: string, options: readonly (readonly [string | number, string])[], fallback: string | number = "") => (
    <Field label={label} error={errors[name]}>
      <select name={name} defaultValue={saved?.[name] ?? fallback} onChange={name === "religion" ? (e) => setReligion(e.target.value) : undefined} className={control}>
        <option value="" disabled>Choose one</option>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </Field>
  );
  const mustHave = (id: MustHave, label: string, disabled = false) => (
    <label className={`flex min-h-11 items-center gap-2.5 text-sm ${disabled ? "opacity-50" : ""}`}>
      <input type="checkbox" checked={must.includes(id) && !disabled} disabled={disabled} className="size-5 shrink-0 accent-signal"
        onChange={(e) => setMust(e.target.checked ? [...must, id] : must.filter((m) => m !== id))} />
      <span>{label}</span>
    </label>
  );

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
        <div>{select("goal", "What are you looking for?", GOALS)}{mustHave("goal", "Must-have: they want the same")}</div>
        <div>{select("religion", "Faith or religion", RELIGIONS)}{mustHave("religion", "Must-have: the same religion", !canRequireReligion(religion))}</div>
        <div>{select("education", "Education", EDUCATION)}{mustHave("education", "Must-have: the same level or higher")}</div>
        <div>
          {select("height_cm", "Your height", HEIGHTS)}
          {mustHave("height", "Must-have: a height range")}
          {must.includes("height") && (
            <div className="grid grid-cols-2 gap-3">
              {select("pref_height_min", "Their height, from", FEET, 152)}
              {select("pref_height_max", "Up to", FEET, 191)}
            </div>
          )}
        </div>
      </div>
      <Field label="What do you do?" error={errors.occupation}>
        <input name="occupation" defaultValue={saved?.occupation} maxLength={60} autoComplete="organization-title" placeholder="Teacher, student, software engineer" className={control} />
      </Field>
      <fieldset>
        <legend className="text-sm font-medium text-espresso">Languages you speak</legend>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {LANGUAGES.map(([id, label]) => (
            <label key={id} className="relative inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-steel bg-foam px-4 font-semibold hover:bg-mist/50 has-checked:border-green has-checked:bg-green has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-signal">
              <input type="checkbox" name="languages" value={id} defaultChecked={saved?.languages.includes(id)} className="absolute inset-0 cursor-pointer opacity-0" />{label}
            </label>
          ))}
        </div>
        {errors.languages && <p className="mt-1.5 text-sm text-signal">{errors.languages}</p>}
        {mustHave("languages", "Must-have: we share a language")}
      </fieldset>
      <p className="rounded-lg bg-mist/50 px-4 py-3 text-sm">
        Each must-have means fewer possible matches, so only tick what really matters. We only use your religion for matching, and our AI never sees it.
      </p>
      {failure && <Alert>{failure}</Alert>}
      <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Continue"}</Button>
    </form>
  );
}
