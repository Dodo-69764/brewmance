import { LinkButton, Screen } from "@/components/ui";

export default function Booking() {
  return (
    <Screen art="looking" title="Pick a café" intro="Café booking opens once you have a match. This screen is coming soon.">
      <LinkButton href="/match" variant="outline" className="mt-auto lg:mt-0">Back to my match</LinkButton>
    </Screen>
  );
}
