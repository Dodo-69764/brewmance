import { LinkButton, Screen } from "@/components/ui";

export default function MatchFeedback() {
  return (
    <Screen art="looking" title="Why didn't you like them?" intro="Your answer will help us find a better match. This screen is coming soon.">
      <LinkButton href="/match" variant="outline" className="mt-auto lg:mt-0">Back to my match</LinkButton>
    </Screen>
  );
}
