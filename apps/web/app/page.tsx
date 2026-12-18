import { LinkButton, Wordmark } from "@/components/ui";

const steps = [
  ["Answer a few odd questions", "What you'd pack in a mystery briefcase says more than a bio."],
  ["Get one match at a time", "No swiping. If nobody fits yet, we keep looking."],
  ["Meet for coffee", "Pick a slot at a partner café and get a discount voucher."],
];

export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 py-6">
      <Wordmark />
      <h1 className="mt-14 font-display text-5xl leading-[1.05] font-semibold text-balance text-espresso">
        One good match. One good coffee.
      </h1>
      <p className="mt-4 text-lg text-mocha">AI matchmaking that sets up first dates at local coffee spots.</p>
      <div className="mt-8 space-y-3">
        <LinkButton href="/start">Get started</LinkButton>
        <LinkButton href="/judge" variant="outline">I have a judge pass</LinkButton>
      </div>
      <ol className="mt-12 space-y-6 border-t border-oat pt-8">
        {steps.map(([title, text], i) => (
          <li key={title} className="flex gap-4">
            <span className="font-display text-2xl text-rose" aria-hidden>{i + 1}</span>
            <div>
              <h2 className="font-semibold text-espresso">{title}</h2>
              <p className="text-mocha">{text}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-auto pt-10 text-sm text-mocha">For people aged 18 and over. Built by Team Cupid 2.0.</p>
    </main>
  );
}
