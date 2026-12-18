"use client";

import { BasicsForm } from "@/components/basics-form";
import { Loading, Screen } from "@/components/ui";
import { useGoNext, useStep } from "@/lib/hooks";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function BasicsPage() {
  const { me, error, refetch } = useStep("/onboarding/basics");
  const goNext = useGoNext();
  if (!me) return <Loading error={error} retry={refetch} />;
  return (
    <Screen step={1} title="The basics">
      <BasicsForm
        submitLabel="Continue"
        onSubmit={async (basics) => {
          const supabase = supabaseBrowser();
          const { data } = await supabase.auth.getUser();
          if (!data.user) throw new Error("Please sign in again.");
          const { error } = await supabase.from("profiles").insert({ ...basics, id: data.user.id });
          if (error && error.code !== "23505") // already saved: just carry on
            throw new Error(error.message.includes("18+") ? error.message : "We couldn't save that. Please try again.");
          await goNext();
        }}
      />
    </Screen>
  );
}
