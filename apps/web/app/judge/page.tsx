"use client";

import { useQueryClient } from "@tanstack/react-query";
import { BasicsForm } from "@/components/basics-form";
import { control, Field, Screen } from "@/components/ui";
import { api } from "@/lib/fetcher";
import { useGoNext } from "@/lib/hooks";

export default function Judge() {
  const client = useQueryClient();
  const goNext = useGoNext();
  return (
    <Screen back="/" fact="poets" title="Welcome, judge" intro="Enter your pass code and a few basics. You'll skip the photos and selfie.">
      <BasicsForm
        askTerms
        submitLabel="Start tasting"
        onSubmit={async (basics, form) => {
          await api("/api/judge/redeem", { body: { code: form.get("code"), terms: true, basics } });
          client.clear();
          await goNext();
        }}
      >
        <Field label="Pass code">
          <input name="code" autoCapitalize="characters" autoComplete="off" className={control} />
        </Field>
      </BasicsForm>
    </Screen>
  );
}
