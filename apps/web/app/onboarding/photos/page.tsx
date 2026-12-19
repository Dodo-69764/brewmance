"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Alert, Button, Loading, Screen } from "@/components/ui";
import { MAX_PHOTOS, MIN_PHOTOS } from "@/lib/basics";
import { api, message, type Photo } from "@/lib/fetcher";
import { useGoNext, useStep } from "@/lib/hooks";
import { resizePhoto } from "@/lib/images/resize";
import { supabaseBrowser } from "@/lib/supabase/client";
import { uuid } from "@/lib/uuid";

async function upload(userId: string, file: File) {
  const { display, thumb, ext } = await resizePhoto(file);
  const name = `${userId}/${uuid()}`;
  const paths = { path_display: `${name}_1080.${ext}`, path_thumb: `${name}_320.${ext}` };
  const bucket = supabaseBrowser().storage.from("photos");
  const results = await Promise.all([
    bucket.upload(paths.path_display, display, { cacheControl: "31536000", contentType: display.type }),
    bucket.upload(paths.path_thumb, thumb, { cacheControl: "31536000", contentType: thumb.type }),
  ]);
  if (results.some((r) => r.error)) throw new Error("The upload failed. Please try again.");
  await api<Photo>("/api/photos/register", { body: paths });
}

export default function PhotosPage() {
  const { me, error, refetch } = useStep("/onboarding/photos", "/onboarding/selfie");
  const client = useQueryClient();
  const goNext = useGoNext();
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState("");
  const [problems, setProblems] = useState<string[]>([]);

  useEffect(() => {
    api("/api/ml/wake", { method: "POST" }).catch(() => {});
  }, []);

  if (!me?.profile) return <Loading error={error} retry={refetch} />;
  const { photos, profile } = me;
  const busy = progress !== "";
  const refresh = () => client.invalidateQueries({ queryKey: ["me"] });

  async function add(files: FileList | null) {
    const picked = [...(files ?? [])].slice(0, MAX_PHOTOS - photos.length);
    if (input.current) input.current.value = "";
    const failed: string[] = [];
    setProblems([]);
    for (const [i, file] of picked.entries()) {
      setProgress(`Checking photo ${i + 1} of ${picked.length}…`);
      try {
        await upload(profile.id, file);
        await refresh();
      } catch (e) {
        failed.push(`${file.name}: ${message(e)}`);
      }
    }
    setProblems(failed);
    setProgress("");
  }

  async function remove(id: string) {
    setProblems([]);
    setProgress("Removing photo…");
    try {
      await api(`/api/photos/${id}`, { method: "DELETE" });
      await refresh();
    } catch (e) {
      setProblems([message(e)]);
    }
    setProgress("");
  }

  return (
    <Screen step="Photos" back="/onboarding/details" fact title="Add your photos" intro={`Add ${MIN_PHOTOS} to ${MAX_PHOTOS} clear photos with only you in them. We'll compare them with a selfie next.`}>
      <ul className="grid grid-cols-3 gap-3 lg:gap-5">
        {photos.map((p) => (
          <li key={p.id} className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element -- avoids the image optimisation quota (docs/08) */}
            <img src={p.url} alt={`Your photo ${p.position}`} className="aspect-[3/4] w-full rounded-lg object-cover" />
            <button type="button" disabled={busy} onClick={() => remove(p.id)} aria-label={`Remove photo ${p.position}`} className="absolute top-1 right-1 grid size-11 place-items-center disabled:opacity-50">
              <span className="grid size-8 place-items-center rounded-full bg-espresso/85 text-milk" aria-hidden>✕</span>
            </button>
          </li>
        ))}
        {photos.length < MAX_PHOTOS && (
          <li>
            <button type="button" disabled={busy} onClick={() => input.current?.click()} className="grid aspect-[3/4] w-full place-items-center rounded-lg border-2 border-dashed border-steel bg-foam text-sm font-bold text-mocha hover:bg-mist/40 disabled:opacity-50">
              + Add photo
            </button>
          </li>
        )}
      </ul>
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => add(e.target.files)} />
      {profile.badge_photo_verified && <p className="rounded-lg bg-mist/50 px-4 py-3 text-sm">You&apos;re verified with these photos. If you add or remove one, you&apos;ll need to take your selfie again.</p>}
      <p role="status" className="min-h-5 text-sm text-mocha">{progress}</p>
      {problems.map((p) => <Alert key={p}>{p}</Alert>)}
      <Button className="mt-auto lg:mt-0" disabled={busy || photos.length < MIN_PHOTOS} onClick={() => goNext(null, { keepHistory: true }).catch((e) => setProblems([message(e)]))}>
        {photos.length < MIN_PHOTOS ? `Add ${MIN_PHOTOS - photos.length} more to continue` : "Continue"}
      </Button>
    </Screen>
  );
}
