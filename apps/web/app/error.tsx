"use client";

import { Actions, Button, LinkButton, Screen } from "@/components/ui";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <Screen art="sorry" title="We spilled something" intro="This page stopped working. Try again, or go back to the home page.">
      <Actions>
        <Button onClick={reset}>Try again</Button>
        <LinkButton href="/" variant="outline">Go to the home page</LinkButton>
      </Actions>
    </Screen>
  );
}
