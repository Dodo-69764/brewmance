"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { BasicsForm } from "@/components/basics-form";
import { Button, Loading, Screen } from "@/components/ui";
import type { Basics } from "@/lib/basics";
import { api } from "@/lib/fetcher";
import { useGoNext, useSignOut, useStep } from "@/lib/hooks";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function BasicsPage() {
  const { me, error, refetch } = useStep("/onboarding/basics");
  const goNext = useGoNext();
  const signOut = useSignOut();
  const saved = useQuery({
    queryKey: ["basics", me?.profile?.id],
    queryFn: () => api<Basics | null>("/api/basics"),
    enabled: !!me?.profile,
    staleTime: 0,
    refetchOnReconnect: false, // a late refresh would replace what's being typed
    meta: { private: true }, // has the date of birth, so it's never saved on the device
  });
  const [askTerms, setAskTerms] = useState<boolean>();
  useEffect(() => {
    supabaseBrowser().auth.getSession()
      .then(({ data }) => setAskTerms(!data.session?.user.user_metadata.terms_accepted_at));
  }, []);
  if (!me || askTerms === undefined || (me.profile && (!saved.data || saved.isFetching)))
    return <Loading error={error ?? (saved.isFetching ? null : saved.error)} retry={() => (error ? refetch() : saved.refetch())} />;
  const judge = me.profile?.is_judge;
  return (
    <Screen step="Basics" fact="pair" title="The basics" intro="Get these right and we'll handle the rest.">
      <BasicsForm
        key={saved.dataUpdatedAt}
        saved={saved.data}
        note={me.profile?.badge_photo_verified && !judge ? "You can change these until you start matching. If you change your date of birth or gender, you'll need to take your selfie again." : undefined}
        askTerms={askTerms}
        submitLabel="Continue"
        onSubmit={async (basics) => {
          if (askTerms) {
            const { error } = await supabaseBrowser().auth.updateUser({ data: { terms_accepted_at: new Date().toISOString() } });
            if (error) throw new Error("We couldn't save that. Please try again.");
          }
          await api("/api/basics", { method: "PUT", body: basics });
          await goNext(null, { keepHistory: true });
        }}
      />
      {!judge && <Button variant="quiet" onClick={signOut}>Sign out and use a different email</Button>}
    </Screen>
  );
}
