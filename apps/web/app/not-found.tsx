import type { Metadata } from "next";
import { LinkButton, Screen } from "@/components/ui";

export const metadata: Metadata = { title: "Page not found | Brewmance" };

export default function NotFound() {
  return (
    <Screen art="looking" title="No page at this stop" intro="The link may be old, or the address may have a typo.">
      <LinkButton href="/" className="mt-auto lg:mt-0">Go to the home page</LinkButton>
    </Screen>
  );
}
