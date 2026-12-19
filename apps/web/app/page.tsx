import { Meeting } from "@/components/meeting";
import { LinkButton } from "@/components/ui";

export default function Home() {
  return (
    <main>
      <Meeting />
      <section className="bg-green text-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-5 py-14 lg:flex-row lg:items-center lg:justify-between lg:px-10 lg:py-20">
          <div>
            <h2 className="text-4xl leading-tight font-extrabold tracking-tight text-balance lg:text-6xl">Somebody&apos;s already on the way.</h2>
            <p className="mt-4 text-lg">For people aged 18 and over. Built by Team Cupid 2.0.</p>
          </div>
          <LinkButton href="/start" variant="light">Find my match</LinkButton>
        </div>
      </section>
    </main>
  );
}
