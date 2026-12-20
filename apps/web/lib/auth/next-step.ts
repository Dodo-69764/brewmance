import { MIN_PHOTOS } from "../basics";
import type { Enums } from "../supabase/types";

/** Pages that need a session. Used by proxy.ts and to check ?next= values. */
const PROTECTED = ["/start", "/onboarding", "/match", "/chat", "/booking", "/me", "/date", "/blocked"];
export const RESET_PATH = "/auth/reset";

export const isProtected = (pathname: string) =>
  PROTECTED.some((p) => pathname === p || pathname.startsWith(`${p}/`));

/** The one place that decides which step someone is on. */
export function nextStep(profile: { status: Enums["user_status_t"] } | null, photoCount: number, hasDetails: boolean): string {
  if (!profile) return "/onboarding/basics";
  if (!hasDetails && (profile.status === "onboarding" || profile.status === "questions")) return "/onboarding/details";
  switch (profile.status) {
    case "onboarding":
      return photoCount < MIN_PHOTOS ? "/onboarding/photos" : "/onboarding/selfie";
    case "blocked_age":
      return "/blocked";
    case "questions":
      return "/onboarding/questions";
    case "dating":
      return "/me";
    default: // waiting, matched, on_cooldown
      return "/match";
  }
}

const SIGNUP = ["/onboarding/basics", "/onboarding/details", "/onboarding/photos", "/onboarding/selfie", "/onboarding/questions"];

/** Judges skip photos and the selfie. */
const JUDGE = ["/onboarding/basics", "/onboarding/details", "/onboarding/questions"];

/** The sign-up step before this one, or null at the start. */
export function previousStep(page: string, isJudge = false): string | null {
  const steps = isJudge ? JUDGE : SIGNUP;
  return steps[steps.indexOf(page) - 1] ?? null;
}

/** Earlier sign-up steps stay open for corrections until the person starts matching. */
export function canGoBackTo(page: string, me: { next: string; signup_open: boolean; profile: { is_judge: boolean } | null }) {
  const steps = me.profile?.is_judge ? JUDGE : SIGNUP;
  return me.signup_open && steps.includes(page) && steps.indexOf(page) < steps.indexOf(me.next);
}

/** Accepts only our own pages, so a crafted link can't send people to another site. */
export function safeNext(raw: string | null | undefined): string | null {
  if (!raw?.startsWith("/")) return null;
  try {
    const url = new URL(raw, "http://app.invalid");
    if (url.origin !== "http://app.invalid") return null;
    if (url.pathname !== RESET_PATH && (url.pathname === "/start" || !isProtected(url.pathname))) return null;
    return url.pathname + url.search;
  } catch {
    return null;
  }
}

/** Goes to the page they asked for, unless they still have sign-up steps to finish. */
export function destination(step: string, wanted?: string | null): string {
  const next = safeNext(wanted);
  return next && (next === RESET_PATH || step === "/match" || step === "/me") ? next : step;
}
