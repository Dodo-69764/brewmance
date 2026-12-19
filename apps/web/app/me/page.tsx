"use client";

import { DetailsCard, LastStop, ProfileCard, VibeCard } from "@/components/profile-card";
import { Actions, Button, LinkButton, Loading, Screen } from "@/components/ui";
import { useDetails, useMe, usePersonality, useSignOut } from "@/lib/hooks";

export default function MePage() {
  const { data, error, refetch } = useMe();
  const vibe = usePersonality(data?.profile?.id);
  const details = useDetails(data?.profile?.id);
  const signOut = useSignOut();
  if (!data) return <Loading error={error} retry={refetch} />;
  // Once the vibe profile exists the questions are done, even though answers can still be changed.
  const next = vibe.data && data.next === "/onboarding/questions" ? "/match" : data.next;
  const open = data.signup_open && !!data.profile;
  const facts = details.data && <DetailsCard details={details.data} edit={open ? "/onboarding/details" : undefined} />;
  const actions = (
    <Actions>
      {next !== "/me" && <LinkButton href={next}>Continue</LinkButton>}
      {open && <LinkButton href="/onboarding/basics" variant="outline">Edit my sign-up</LinkButton>}
      <Button variant="outline" onClick={signOut}>Sign out</Button>
    </Actions>
  );
  return (
    <Screen layout="wide" title="Your profile" intro={open ? "You can change anything here until you start matching." : undefined}>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start lg:gap-8">
        <div className="space-y-5 lg:space-y-8">
          {data.profile && <ProfileCard profile={data.profile} photos={data.photos} />}
          {!data.photos.length && facts}
        </div>
        <div className="space-y-5 lg:space-y-8">
          {vibe.data && <VibeCard vibe={vibe.data} />}
          {data.photos.length > 0 && facts}
        </div>
      </div>
      {vibe.data ? <LastStop vibe={vibe.data} almost={next === "/match"}>{actions}</LastStop> : actions}
    </Screen>
  );
}
