"use client";

import { useEffect, useState } from "react";
import { BasicsForm } from "@/components/basics-form";
import { Loading, Screen } from "@/components/ui";
import { useGoNext, useStep } from "@/lib/hooks";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function BasicsPage() {
  const { me, error, refetch } = useStep("/onboarding/basics");
  const goNext = useGoNext();
  const [askTerms, setAskTerms] = useState<boolean>();
  useEffect(() => {
    supabaseBrowser().auth.getSession()
      .then(({ data }) => setAskTerms(!data.session?.user.user_metadata.terms_accepted_at));
  }, []);
  if (!me || askTerms === undefined) return <Loading error={error} retry={refetch} />;
  return (
    <Screen step={1} title="The basics">
      <BasicsForm
        askTerms={askTerms}
        submitLabel="Continue"
        onSubmit={async (basics) => {
          const supabase = supabaseBrowser();
          const { data } = await supabase.auth.getUser();
          if (!data.user) throw new Error("Please sign in again.");
          if (askTerms) {
            const { error } = await supabase.auth.updateUser({ data: { terms_accepted_at: new Date().toISOString() } });
            if (error) throw new Error("We couldn't save that. Please try again.");
          }
          const { error } = await supabase.from("profiles").insert({ ...basics, id: data.user.id });
          if (error && error.code !== "23505") // already saved: just carry on
            throw new Error(error.message.includes("18+") ? error.message : "We couldn't save that. Please try again.");
          await goNext();
        }}
      />
    </Screen>
  );
}
