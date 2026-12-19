"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Guard } from "@/components/guard";
import { Alert, Button } from "@/components/ui";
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
    <article className="overflow-hidden rounded-xl border border-mist bg-foam">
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

/** Gemma is called again only when the person taps the button (never on page load). */
function BrewingCard() {
  const client = useQueryClient();
  const retry = useMutation({
    mutationFn: () => api<{ ready: boolean }>("/api/answers/complete", { method: "POST" }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["personality"] }),
  });
  return (
    <section className="space-y-3 rounded-xl border border-mist bg-foam p-5">
      <Guard pose={retry.data?.ready === false ? "sorry" : "brewing"} className="mx-auto w-56" />
      <h2 className="font-display text-2xl font-extrabold tracking-tight text-espresso">Your vibe profile is still brewing</h2>
      <p>Our AI was too busy to read your answers. They&apos;re saved, so you don&apos;t need to answer again.</p>
      {retry.error && <Alert>{message(retry.error)}</Alert>}
      {retry.data?.ready === false && <Alert>It&apos;s still busy. Please try again in a few minutes.</Alert>}
      <Button variant="outline" onClick={() => retry.mutate()} disabled={retry.isPending}>
        {retry.isPending ? "Reading your vibe… this can take a minute" : "Try again"}
      </Button>
    </section>
  );
}

export function VibeCard({ vibe }: { vibe: Vibe }) {
  if (!vibe.ready) return <BrewingCard />;
  return (
    <section className="space-y-4 rounded-xl bg-green p-5 text-white">
      <div className="flex items-center gap-3">
        <span className="grid size-16 shrink-0 place-items-center rounded-full bg-milk"><Guard className="w-12" /></span>
        <h2 className="font-display text-2xl leading-tight font-extrabold tracking-tight">How Brewmance sees you</h2>
      </div>
      <p className="text-lg leading-relaxed">{vibe.summary}</p>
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
    </section>
  );
}
