import { LinkButton, Screen } from "@/components/ui";

export default function DateFeedback() {
  return (
    <Screen title="How did it go?" intro="You'll tell us about your date here. This screen is coming soon.">
      <LinkButton href="/match" variant="outline" className="mt-auto">Back to my match</LinkButton>
    </Screen>
  );
}
