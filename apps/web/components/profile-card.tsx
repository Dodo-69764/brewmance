"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { CupStop, Guard } from "@/components/guard";
import { Track, Train } from "@/components/train";
import { Alert, Button } from "@/components/ui";
import { type Details, EDUCATION, GOALS, heightLabel, labelOf, LANGUAGES, type MustHave, RELIGIONS } from "@/lib/details";
import { api, message, type Photo, type PublicProfile, type Vibe } from "@/lib/fetcher";
import { SOCIAL_TYPES } from "@/lib/social";

export function Badges({ photo, age, judge }: { photo: boolean; age: boolean; judge?: boolean }) {
  // Judges skip the checks, so don't claim they passed them.
  if (judge) return <p className="w-fit rounded-md bg-mist/70 px-2.5 py-1 text-sm font-medium">Judge pass: photo and age checks skipped</p>;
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
        <Badges photo={profile.badge_photo_verified} age={profile.badge_age_verified} judge={profile.is_judge} />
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

const ROUTE = ["Sign-up", "Your vibe", "Your match"];

/** The end of sign-up: where someone sits between introvert and extrovert, and their train one stop from their match. */
export function LastStop({ vibe, almost, unverified, children }: { vibe: Vibe; /** Matching is the next step. */ almost: boolean; /** They skipped the selfie. */ unverified: boolean; children: React.ReactNode }) {
  const { social_energy: energy, social_type, personality_type } = vibe;
  if (!vibe.ready) return children;
  const word = energy === null ? "" : energy < 35 ? "More introvert" : energy > 65 ? "More extrovert" : SOCIAL_TYPES.balanced[0];
  const [name, about] = social_type ? SOCIAL_TYPES[social_type] : [word, ""];
  return (
    <section className="pass overflow-hidden p-5 lg:p-10">
      <h2 className="text-3xl leading-tight font-extrabold tracking-tight text-balance text-espresso lg:text-5xl">{almost ? "You're one stop away from your match" : "Your social battery"}</h2>
      {energy !== null && (
        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center lg:gap-12">
          <div>
            <h3 className="text-2xl font-extrabold text-espresso">{name}</h3>
            {about && <p className="mt-1 text-lg text-mocha">{about}</p>}
            {personality_type && <p className="mt-2 text-mocha">Your type: <strong className="text-espresso">{personality_type}</strong></p>}
          </div>
          <div>
            <p className="sr-only">{energy} out of 100, where 0 is introvert and 100 is extrovert.</p>
            <div aria-hidden className="relative pt-16">
              <div className="spectrum h-5 rounded-full" />
              <div className="absolute bottom-0 w-14 -translate-x-1/2" style={{ left: `${5 + energy * 0.9}%` }}>
                <Guard />
                <span className="mx-auto block h-7 w-1.5 rounded-full bg-espresso" />
              </div>
            </div>
            <div aria-hidden className="mt-3 flex justify-between font-bold"><span>Introvert</span><span>Extrovert</span></div>
          </div>
        </div>
      )}
      {almost && unverified && <p className="mt-6 text-lg">We only match people with the Photo verified badge, so take your selfie before matching opens.</p>}
      <div className="mt-8">{children}</div>
      {almost && (
        <div aria-hidden className="relative mx-8 mt-24 h-16 sm:mx-16 sm:mt-28">
          <Track className="absolute top-0 -right-40 -left-40 text-steel/60" />
          <Track className="absolute top-0 right-[32%] -left-40 text-signal sm:right-[18%]" />
          {ROUTE.map((stop, i) => (
            <div key={stop} className="absolute top-4" style={{ left: `${i * 50}%` }}>
              {i < 2 && <span className="absolute size-5 -translate-1/2 rounded-full border-[3px] border-espresso bg-signal" />}
              {i === 2 && <CupStop className="absolute size-14 max-w-none -translate-1/2" />}
              <span className={`absolute top-8 -translate-x-1/2 whitespace-nowrap ${i === 2 ? "font-extrabold text-espresso" : "font-medium text-mocha"}`}>{i < 2 && "✓ "}{stop}</span>
            </div>
          ))}
          <div className="step-train absolute bottom-[calc(100%-1.6rem)] left-[68%] w-24 -translate-x-1/2 sm:left-[82%] sm:w-44"><Train color="var(--color-signal)" /></div>
        </div>
      )}
    </section>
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
        <div>
          <h2 className="font-bold text-mocha">How Brewmance sees you</h2>
          <p className="text-2xl leading-tight font-extrabold tracking-tight text-balance text-espresso lg:text-4xl">{vibe.title || "Your vibe"}</p>
        </div>
      </div>
      <div className="space-y-5 rounded-b-[1.25rem] bg-green p-5 text-white lg:p-7">
      <p className="text-lg leading-relaxed">{vibe.summary}</p>
      {vibe.order && <p className="rounded-lg border-2 border-dashed border-white/50 px-4 py-3"><strong>Your order:</strong> {vibe.order}</p>}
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
