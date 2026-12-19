"use client";

import { Button, Loading, Screen } from "@/components/ui";
import { useSignOut, useStep } from "@/lib/hooks";

export default function Blocked() {
  const { me, error, refetch } = useStep("/blocked");
  const signOut = useSignOut();
  if (!me) return <Loading error={error} retry={refetch} />;
  return (
    <Screen art="looking" title="We need to check your age" intro="We need to verify your age with your CNIC. This feature is coming soon.">
      <p>Brewmance is only for people aged 18 and over. Age estimates from a selfie can be wrong, so you&apos;ll be able to prove your age here once CNIC checks are ready.</p>
      <Button variant="outline" className="mt-auto lg:mt-0" onClick={signOut}>Sign out</Button>
    </Screen>
  );
}
