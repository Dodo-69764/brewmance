import type { Battery, SocialType } from "./social";
import type { Enums } from "./supabase/types";

export async function api<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const method = init?.method ?? (init?.body ? "POST" : "GET");
  const send = () =>
    fetch(path, {
      method,
      headers: init?.body ? { "Content-Type": "application/json" } : undefined,
      body: init?.body ? JSON.stringify(init.body) : undefined,
    });
  const res = await send()
    .catch(async (e) => {
      if (method !== "GET" && method !== "PUT") throw e; // anything else might happen twice
      await new Promise((r) => setTimeout(r, 800));
      return send();
    })
    .catch(() => {
      throw new Error(navigator.onLine ? "We couldn't reach Brewmance. Please try again in a moment." : "You seem to be offline. Check your connection and try again.");
    });
  const data = await res.json().catch(() => null);
  // Signed out (session ended or the account is gone): go to sign in, then come back here.
  if (res.status === 401 && typeof window !== "undefined" && !location.pathname.startsWith("/auth")) {
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full load drops the cached data of the old session
    location.assign(`/auth?next=${encodeURIComponent(location.pathname)}`);
  }
  if (!res.ok) throw new Error(data?.error ?? "Something went wrong. Please try again.");
  return data as T;
}

export type Photo = { id: string; position: number; url: string };
export type PublicProfile = {
  id: string;
  display_name: string;
  age: number;
  gender: Enums["gender_t"];
  seeking: Enums["gender_t"];
  city: string;
  city_verified: boolean;
  bio: string | null;
  badge_photo_verified: boolean;
  badge_age_verified: boolean;
  status: Enums["user_status_t"];
  is_demo: boolean;
  is_judge: boolean;
};
/** `ready` is false while the AI hasn't managed to write the profile yet. */
export type Vibe = { ready: boolean; title: string; order: string; summary: string; social_energy: number | null; social_type: SocialType | null; personality_type: string | null; battery: Battery | null; intro: { topic: string; text: string }[]; talking_points: string[] };
/** `signup_open` means earlier sign-up steps can still be edited. */
export type Me = { profile: PublicProfile | null; photos: Photo[]; next: string; signup_open: boolean };

export const message = (e: unknown) =>
  e instanceof Error ? e.message : "Something went wrong. Please try again.";
