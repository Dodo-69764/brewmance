"use client";

import { ProfileCard } from "@/components/profile-card";
import { Button, LinkButton, Loading, Screen } from "@/components/ui";
import { useMe, useSignOut } from "@/lib/hooks";

export default function MePage() {
  const { data, error, refetch } = useMe();
  const signOut = useSignOut();
  if (!data) return <Loading error={error} retry={refetch} />;
  return (
    <Screen title="Your profile">
      {data.profile && <ProfileCard profile={data.profile} photos={data.photos} />}
      <div className="mt-auto space-y-3">
        <LinkButton href={data.next}>Continue</LinkButton>
        <Button variant="outline" onClick={signOut}>Sign out</Button>
      </div>
    </Screen>
  );
}
