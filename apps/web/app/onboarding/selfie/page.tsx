"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Guard } from "@/components/guard";
import { Badges } from "@/components/profile-card";
import { Actions, Alert, Button, LinkButton, Loading, Screen } from "@/components/ui";
import { api, message } from "@/lib/fetcher";
import { detectCity } from "@/lib/geo";
import { useGoNext, useStep } from "@/lib/hooks";
import { encodeCanvas } from "@/lib/images/resize";

type Result = {
  status: string;
  photo_badge: boolean;
  age_badge: boolean;
  photos_matched: number;
  photos_total: number;
  city_match: boolean | null;
  city_claimed: string;
};

/** One camera frame as base64 JPEG. Drawn unmirrored, unlike the preview. */
async function grabFrame(v: HTMLVideoElement) {
  const ratio = Math.min(1, 1080 / Math.max(v.videoWidth, v.videoHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(v.videoWidth * ratio);
  canvas.height = Math.round(v.videoHeight * ratio);
  canvas.getContext("2d")!.drawImage(v, 0, 0, canvas.width, canvas.height);
  const blob = await encodeCanvas(canvas, "image/jpeg", 0.88);
  if (!blob) throw new Error("We couldn't take that selfie. Please try again.");
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = () => reject(new Error("We couldn't read that selfie. Please try again."));
    reader.readAsDataURL(blob);
  });
}

export default function SelfiePage() {
  const { me, error, refetch } = useStep("/onboarding/selfie");
  const goNext = useGoNext();
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const city = useRef<Promise<string | null> | null>(null);
  const [camera, setCamera] = useState<"off" | "starting" | "on">("off");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [result, setResult] = useState<Result>();

  const stop = useCallback(() => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  }, []);
  useEffect(() => {
    api("/api/ml/wake", { method: "POST" }).catch(() => {});
    return stop;
  }, [stop]);

  if (!me) return <Loading error={error} retry={refetch} />;

  async function start() {
    setProblem("");
    if (!window.isSecureContext) {
      setProblem("Browsers only allow the camera on a secure (https) address, and this one isn't. Skip the selfie for now and do it later from your profile.");
      return;
    }
    setCamera("starting");
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false,
      });
      video.current!.srcObject = stream.current;
      await video.current!.play();
      setCamera("on");
      city.current ??= detectCity();
    } catch {
      stop();
      setCamera("off");
      setProblem("We couldn't use your camera. Allow camera access in your browser, then try again.");
    }
  }

  async function proceed() {
    try {
      await goNext(null, { keepHistory: true });
      setResult(undefined); // this screen stays in memory, and the photos may change later
    } catch (e) {
      setProblem(message(e));
    }
  }

  async function skip() {
    setBusy(true);
    setProblem("");
    try {
      // Already skipped once: the questions are open, so there's nothing to change.
      if (me!.profile?.status === "onboarding") await api("/api/verify/skip", { method: "POST" });
      stop();
      setCamera("off");
      await goNext(null, { keepHistory: true });
    } catch (e) {
      setProblem(message(e));
    } finally {
      setBusy(false);
    }
  }

  async function capture() {
    const v = video.current!;
    v.pause();
    setBusy(true);
    setProblem("");
    try {
      const selfie = await grabFrame(v);
      const res = await api<Result>("/api/verify", { body: { selfie, detected_city: await city.current } });
      stop();
      setCamera("off");
      if (res.status === "blocked_age") await goNext();
      else setResult(res);
    } catch (e) {
      setProblem(message(e));
      v.play().catch(() => {});
    } finally {
      setBusy(false);
    }
  }

  if (!result && me.profile?.badge_photo_verified) {
    return (
      <Screen step="Selfie" back="/onboarding/photos" title="You're already verified" intro="Your selfie matched your photos, so there's nothing more to do here.">
        <Badges photo age={me.profile.badge_age_verified} />
        <LinkButton href="/onboarding/questions" className="mt-auto lg:mt-0">Continue</LinkButton>
      </Screen>
    );
  }

  if (result) {
    return (
      <Screen step="Selfie" back="/onboarding/photos" art={result.photo_badge ? undefined : "sorry"} title={result.photo_badge ? "It's really you" : "That didn't quite match"}>
        <Badges photo={result.photo_badge} age={result.age_badge} />
        <p>Your selfie matched {result.photos_matched} of your {result.photos_total} photos.</p>
        {!result.photo_badge && <p className="text-mocha">We need at least 2 matches. Retake your selfie in good light, or use clearer photos.</p>}
        {result.photo_badge && !result.age_badge && <p className="text-mocha">We couldn&apos;t confirm your age from this selfie, so you won&apos;t have the age badge. You can still be matched.</p>}
        {result.city_match === false && <Alert>You don&apos;t seem to be in {result.city_claimed} right now, so your city isn&apos;t verified. You can still carry on.</Alert>}
        <Actions>
          {problem && <Alert>{problem}</Alert>}
          {result.photo_badge ? (
            <Button onClick={proceed}>Continue</Button>
          ) : (
            <>
              <Button onClick={() => setResult(undefined)}>Retake selfie</Button>
              <Button variant="outline" onClick={() => router.push("/onboarding/photos")}>Change photos</Button>
            </>
          )}
        </Actions>
      </Screen>
    );
  }

  return (
    <Screen step="Selfie" back="/onboarding/photos" fact title="Take a live selfie" intro="Face the light and fill the oval. We check it against your photos, then discard it. It's never saved.">
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-lg bg-espresso lg:aspect-[4/3]">
        <video ref={video} playsInline muted aria-label="Camera preview" className="size-full -scale-x-100 object-cover" />
        <div aria-hidden className="pointer-events-none absolute inset-x-[16%] inset-y-[12%] rounded-[50%] lg:inset-x-[31%] lg:inset-y-[7%] border-2 border-dashed border-milk/70" />
        {busy && camera === "on" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-milk/90 font-bold text-espresso">
            <Guard pose="brewing" className="w-56" />
            <p role="status">Checking your selfie…</p>
          </div>
        )}
      </div>
      <p className="text-sm text-mocha">We also ask for your location once, to confirm your city. Only the city name is saved.</p>
      <p className="text-sm text-mocha">You can skip this and do it later from your profile. Until then you won&apos;t have the Photo verified badge, and we only match people who do.</p>
      {problem && <Alert>{problem}</Alert>}
      <Actions>
        {camera === "on" ? (
          <Button onClick={capture} disabled={busy}>Take selfie</Button>
        ) : (
          <Button onClick={start} disabled={camera === "starting"}>{camera === "starting" ? "Starting camera…" : "Turn on camera"}</Button>
        )}
        <Button variant="outline" onClick={skip} disabled={busy}>Skip for now</Button>
      </Actions>
    </Screen>
  );
}
