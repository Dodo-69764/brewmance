"use client";

import { CupStop, Guard, useIdle } from "@/components/guard";
import { LinkButton, Wordmark } from "@/components/ui";

/** The two lines run side by side down the gutter: red is you, green is your match. */
const Lines = ({ end }: { end?: boolean }) => (
  <div aria-hidden className={`absolute top-0 left-0 ${end ? "h-8" : "h-full"}`}>
    <div className="absolute left-[13px] h-full w-3.5 bg-signal" />
    <div className="absolute left-[37px] h-full w-3.5 bg-green" />
  </div>
);

const Stop = ({ title, text, marker, end, children }: { title: string; text: string; marker: React.ReactNode; end?: boolean; children?: React.ReactNode }) => (
  <li className="relative pb-14 pl-24 last:pb-0 sm:pl-28">
    <Lines end={end} />
    <div aria-hidden className="absolute top-0 left-0 flex h-9 w-16 items-center">{marker}</div>
    <h2 className="text-2xl leading-9 font-extrabold tracking-tight text-espresso sm:text-3xl">{title}</h2>
    <p className="mt-1 max-w-md text-lg text-mocha">{text}</p>
    {children}
  </li>
);

export default function Home() {
  const cold = useIdle();
  return (
    <main className="min-h-dvh overflow-x-clip pb-10">
      <div className="mx-auto max-w-5xl px-5">
        <header className="py-6"><Wordmark /></header>
        <h1 className="mt-4 font-display text-[clamp(2.75rem,12vw,5.5rem)] leading-[0.98] font-extrabold tracking-[-0.035em] text-espresso">
          <span className="block">One good match.</span>
          <span className="block">One good coffee.</span>
        </h1>
        <p className="mt-5 max-w-md text-xl text-mocha">AI matchmaking that sets up first dates at local coffee spots.</p>
        <div className="mt-7 flex flex-col gap-3 sm:max-w-md sm:flex-row">
          <LinkButton href="/start">Get started</LinkButton>
          <LinkButton href="/judge" variant="outline">I have a judge pass</LinkButton>
        </div>

        {/* Two lines arrive from opposite sides, then travel together. The art overlaps the buttons on wide screens, so it must ignore clicks. */}
        <div className="pointer-events-none relative h-72 sm:h-80 lg:-mt-36">
          <div aria-hidden className="absolute top-44 bottom-0 left-[37px] w-screen rounded-tl-[44px] border-t-[14px] border-l-[14px] border-green sm:top-52" />
          <div aria-hidden className="absolute top-56 right-[calc(100%-27px)] bottom-0 w-screen rounded-tr-[20px] border-t-[14px] border-r-[14px] border-signal sm:top-64" />
          <Guard cold={cold} className="absolute right-6 bottom-[calc(100%-11.2rem)] w-32 sm:bottom-[calc(100%-13.2rem)] sm:w-40 lg:right-0 lg:w-60" />
          <p aria-hidden className={`absolute top-16 right-44 max-w-36 text-right text-base leading-snug font-bold text-espresso transition-opacity duration-700 sm:top-20 sm:right-52 lg:top-32 lg:right-64 ${cold ? "opacity-100" : "opacity-0"}`}>
            Still there? Your coffee&apos;s getting cold.
          </p>
        </div>

        <ol>
          <Stop title="Answer a few odd questions" text="What you'd pack in a mystery briefcase says more than a bio."
            marker={<span className="ml-1 size-8 rounded-full border-[6px] border-espresso bg-foam" />} />
          <Stop title="Get one match at a time" text="No swiping. If nobody fits yet, we keep looking."
            marker={<span className="ml-1 h-8 w-14 rounded-full border-[6px] border-espresso bg-foam" />} />
          <Stop end title="Meet for coffee" text="Pick a slot at a partner café and get a discount voucher."
            marker={<CupStop className="mt-6 -ml-1 size-[4.5rem] shrink-0" />} />
        </ol>
        <p className="mt-16 text-base text-mocha">For people aged 18 and over. Built by Team Cupid 2.0.</p>
      </div>
    </main>
  );
}
