"use client";

import { ProfileCard, VibeCard } from "@/components/profile-card";
import { Button, LinkButton, Loading, Screen } from "@/components/ui";
import { useMe, usePersonality, useSignOut } from "@/lib/hooks";

export default function MePage() {
  const { data, error, refetch } = useMe();
  const vibe = usePersonality(data?.profile?.id);
  const signOut = useSignOut();
  if (!data) return <Loading error={error} retry={refetch} />;
  // Once the vibe profile exists the questions are done, even though answers can still be changed.
  const next = vibe.data && data.next === "/onboarding/questions" ? "/match" : data.next;
  return (
    <Screen title="Your profile">
      {data.profile && <ProfileCard profile={data.profile} photos={data.photos} />}
      {vibe.data && <VibeCard vibe={vibe.data} />}
      <div className="mt-auto space-y-3">
        {next !== "/me" && <LinkButton href={next}>Continue</LinkButton>}
        <Button variant="outline" onClick={signOut}>Sign out</Button>
      </div>
    </Screen>
  );
}
