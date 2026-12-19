"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { Guard } from "@/components/guard";
import { Track, Train } from "@/components/train";
import { Alert, Button } from "@/components/ui";
import { type Details, EDUCATION, GOALS, heightLabel, labelOf, LANGUAGES, type MustHave, RELIGIONS } from "@/lib/details";
import { api, message, type Photo, type PublicProfile, type Vibe } from "@/lib/fetcher";

export function Badges({ photo, age }: { photo: boolean; age: boolean }) {
  return (
    <ul className="flex flex-wrap gap-2 text-sm font-medium">
      {photo && <li className="rounded-md bg-[#e3edfb] px-2.5 py-1 text-[#1d4f91]">✓ Photo verified</li>}
      {age && <li className="rounded-md bg-[#d9ebe5] px-2.5 py-1 text-green">✓ Age verified</li>}
    </ul>
  );
}

/** Every profile shown in the app uses this card, so demo profiles are always labelled. */
export function ProfileCard({ profile, photos }: { profile: PublicProfile; photos: Photo[] }) {
  return (
    <article className="pass overflow-hidden">
      {photos.length > 0 && (
        <div className="flex snap-x snap-mandatory overflow-x-auto" tabIndex={0} role="group" aria-label="Photos">
          {photos.map((p) => (
            // eslint-disable-next-line @next/next/no-img-element -- avoids the image optimisation quota (docs/08)
            <img key={p.id} src={p.url} alt={`${profile.display_name}, photo ${p.position}`} loading="lazy" className="aspect-[4/5] w-full shrink-0 snap-center object-cover" />
          ))}
        </div>
      )}
      <div className="space-y-3 p-5">
        {profile.is_demo && (
          <p className="rounded-lg bg-espresso px-3 py-1.5 text-sm font-medium text-milk">
            Demo profile · created by Team Cupid 2.0
          </p>
        )}
        <h2 className="font-display text-3xl font-extrabold tracking-tight text-espresso">
          {profile.display_name}, {profile.age}
        </h2>
        <p className="text-mocha">{profile.city}</p>
        {profile.bio && <p>{profile.bio}</p>}
        <Badges photo={profile.badge_photo_verified} age={profile.badge_age_verified} />
      </div>
    </article>
  );
}

/** The AI is called again only when the person taps the button (never on page load). */
function BrewingCard() {
  const client = useQueryClient();
  const retry = useMutation({
    mutationFn: () => api<{ ready: boolean }>("/api/answers/complete", { method: "POST" }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["personality"] }),
  });
  return (
    <section className="pass">
      <div className="pass-stub bg-peach p-5"><Guard pose={retry.data?.ready === false ? "sorry" : "brewing"} className="mx-auto w-56" /></div>
      <div className="space-y-3 p-5 lg:p-7">
      <h2 className="font-display text-2xl font-extrabold tracking-tight text-espresso">Your vibe profile is still brewing</h2>
      <p>Our AI was too busy to read your answers. They&apos;re saved, so you don&apos;t need to answer again.</p>
      {retry.error && <Alert>{message(retry.error)}</Alert>}
      {retry.data?.ready === false && <Alert>It&apos;s still busy. Please try again in a few minutes.</Alert>}
      <Button variant="outline" onClick={() => retry.mutate()} disabled={retry.isPending}>
        {retry.isPending ? "Reading your vibe… this can take a minute" : "Try again"}
      </Button>
      </div>
    </section>
  );
}

/** Where the AI places someone between introvert and extrovert, as a train on a line. */
function EnergyLine({ energy }: { energy: number }) {
  const word = energy < 35 ? "more introvert" : energy > 65 ? "more extrovert" : "a bit of both";
  return (
    <div>
      <h3 className="font-bold">Your social battery: {word}</h3>
      <div aria-hidden className="relative mt-12 h-6">
        <Track className="track-sm absolute inset-x-0 top-0 text-white/80" />
        <div className="absolute bottom-[calc(100%-0.9rem)] w-20 -translate-x-1/2" style={{ left: `${8 + energy * 0.84}%` }}><Train color="var(--color-signal)" /></div>
      </div>
      <div className="mt-1 flex justify-between text-sm"><span>Introvert</span><span>Extrovert</span></div>
    </div>
  );
}

/** My own facts. Nobody else sees this card. */
export function DetailsCard({ details, edit }: { details: Details; edit?: string }) {
  const must = (id: MustHave) => details.must_haves.includes(id);
  const rows: [string, string, boolean][] = [
    ["Looking for", labelOf(GOALS, details.goal), must("goal")],
    ["Height", heightLabel(details.height_cm), must("height")],
    ["Education", labelOf(EDUCATION, details.education), must("education")],
    ["Work", details.occupation, false],
    ["Religion", labelOf(RELIGIONS, details.religion), must("religion")],
    ["Languages", details.languages.map((l) => labelOf(LANGUAGES, l)).join(", "), must("languages")],
  ];
  return (
    <section className="pass p-5 lg:p-7">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-2xl font-extrabold tracking-tight text-espresso">Connection points</h2>
        {edit && <Link href={edit} className="font-bold text-signal underline-offset-4 hover:underline">Edit</Link>}
      </div>
      <dl className="mt-3 divide-y divide-mist">
        {rows.map(([name, value, isMust]) => (
          <div key={name} className="flex flex-wrap items-baseline gap-x-4 py-2.5">
            <dt className="w-28 text-mocha">{name}</dt>
            <dd className="flex-1 font-semibold">{value}</dd>
            {isMust && <dd className="rounded-md bg-signal-soft px-2 py-0.5 text-sm font-bold text-signal">Must-have</dd>}
          </div>
        ))}
      </dl>
    </section>
  );
}

export function VibeCard({ vibe }: { vibe: Vibe }) {
  if (!vibe.ready) return <BrewingCard />;
  return (
    <section className="pass">
      <div className="pass-stub flex items-center gap-4 bg-mint p-5 lg:gap-6 lg:px-7">
        <Guard pose="drinking" className="w-20 shrink-0 lg:w-28" />
        <h2 className="font-display text-2xl leading-tight font-extrabold tracking-tight text-espresso lg:text-3xl">How Brewmance sees you</h2>
      </div>
      <div className="space-y-5 rounded-b-[1.25rem] bg-green p-5 text-white lg:p-7">
      <p className="text-lg leading-relaxed">{vibe.summary}</p>
      {vibe.social_energy !== null && <EnergyLine energy={vibe.social_energy} />}
      {vibe.talking_points.length > 0 && (
        <>
          <h3 className="font-bold">What your date could ask you</h3>
          <ul className="space-y-2">
            {vibe.talking_points.map((t) => (
              <li key={t} className="rounded-lg bg-foam px-4 py-3 text-ink">{t}</li>
            ))}
          </ul>
        </>
      )}
      </div>
    </section>
  );
}
