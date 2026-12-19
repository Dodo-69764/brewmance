"use client";

import { DetailsForm } from "@/components/details-form";
import { Loading, Screen } from "@/components/ui";
import { api } from "@/lib/fetcher";
import { useDetails, useGoNext, useStep } from "@/lib/hooks";

export default function DetailsPage() {
  const { me, error, refetch } = useStep("/onboarding/details");
  const goNext = useGoNext();
  const saved = useDetails(me?.profile?.id);
  if (!me || saved.data === undefined || saved.isFetching)
    return <Loading error={error ?? (saved.isFetching ? null : saved.error)} retry={() => (error ? refetch() : saved.refetch())} />;
  return (
    <Screen step="About you" back="/onboarding/basics" fact="salt" title="A little more about you" intro="These are the facts we match on. Tick the ones your match must share.">
      <DetailsForm
        key={saved.dataUpdatedAt}
        saved={saved.data}
        onSubmit={async (details) => {
          await api("/api/details", { method: "PUT", body: details });
          await goNext(null, { keepHistory: true });
        }}
      />
    </Screen>
  );
}
