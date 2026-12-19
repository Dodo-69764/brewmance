"use client";

import { Actions, LinkButton, Loading, Screen } from "@/components/ui";
import { useStep } from "@/lib/hooks";

export default function Match() {
  const { me, error, refetch } = useStep("/match", "/onboarding/questions");
  if (!me) return <Loading error={error} retry={refetch} />;
  return (
    <Screen art="looking" title="Matching opens soon" intro="Matching isn't switched on yet. When it is, your one match will appear here.">
      <Actions>
        <LinkButton href="/me">See my profile</LinkButton>
        <LinkButton href="/onboarding/questions" variant="outline">Review my answers</LinkButton>
      </Actions>
    </Screen>
  );
}
