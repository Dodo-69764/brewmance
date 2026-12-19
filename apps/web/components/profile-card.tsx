import type { Photo, PublicProfile, Vibe } from "@/lib/fetcher";

export function Badges({ photo, age }: { photo: boolean; age: boolean }) {
  return (
    <ul className="flex flex-wrap gap-2 text-sm font-medium">
      {photo && <li className="rounded-full bg-[#e3edfb] px-3 py-1 text-[#1d4f91]">✓ Photo verified</li>}
      {age && <li className="rounded-full bg-[#e2f2e6] px-3 py-1 text-[#22643a]">✓ Age verified</li>}
    </ul>
  );
}

/** Every profile shown in the app uses this card, so demo profiles are always labelled. */
export function ProfileCard({ profile, photos }: { profile: PublicProfile; photos: Photo[] }) {
  return (
    <article className="overflow-hidden rounded-2xl border border-oat bg-foam">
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
          <p className="rounded-lg bg-espresso px-3 py-1.5 text-sm font-medium text-cream">
            Demo profile · created by Team Cupid 2.0
          </p>
        )}
        <h2 className="font-display text-2xl font-semibold text-espresso">
          {profile.display_name}, {profile.age}
        </h2>
        <p className="text-mocha">{profile.city}</p>
        {profile.bio && <p>{profile.bio}</p>}
        <Badges photo={profile.badge_photo_verified} age={profile.badge_age_verified} />
      </div>
    </article>
  );
}

export function VibeCard({ vibe }: { vibe: Vibe }) {
  return (
    <section className="space-y-3 rounded-2xl border border-oat bg-foam p-5">
      <h2 className="font-display text-xl font-semibold text-espresso">How Brewmance sees you</h2>
      <p>{vibe.summary}</p>
      {vibe.talking_points.length > 0 && (
        <>
          <h3 className="text-sm font-medium text-mocha">Good things to talk about</h3>
          <ul className="flex flex-wrap gap-2 text-sm">
            {vibe.talking_points.map((t) => (
              <li key={t} className="rounded-2xl bg-oat/60 px-3 py-1.5 text-espresso">{t}</li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
