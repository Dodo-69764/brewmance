import { message } from "../fetcher";

const BY_CODE: Record<string, string> = {
  invalid_credentials: "That email and password don't match. Try again, or reset your password.",
  user_already_exists: "You already have an account with this email. Sign in instead.",
  email_exists: "You already have an account with this email. Sign in instead.",
  email_address_invalid: "That email address doesn't look right.",
  validation_failed: "That email address doesn't look right.",
  weak_password: "Choose a stronger password with at least 8 characters.",
  same_password: "Choose a password you haven't used here before.",
  over_request_rate_limit: "Too many tries. Wait a few minutes and try again.",
  over_email_send_rate_limit: "We've sent too many emails for now. Try again in an hour.",
  email_address_not_authorized: "We can't send emails to this address yet. Try signing in with Google instead.",
  signup_disabled: "New accounts are paused right now.",
};

/** Turns a Supabase sign-in error into something a person can act on. */
export function authMessage(e: unknown): string {
  const { code, status, name } = (e ?? {}) as { code?: string; status?: number; name?: string };
  if (code && BY_CODE[code]) return BY_CODE[code];
  if (status === 429) return BY_CODE.over_request_rate_limit;
  if (name === "AuthRetryableFetchError") return "We couldn't reach the server. Check your connection and try again.";
  if (name?.startsWith("Auth")) return "We couldn't sign you in. Please try again.";
  return message(e);
}

/** ?error= values set by /auth/callback. Anything else is ignored. */
export const CALLBACK_ERRORS: Record<string, string> = {
  cancelled: "Google sign-in was cancelled. Try again, or use your email.",
  failed: "We couldn't sign you in. Please try again.",
  link: "That reset link has expired or was opened in a different browser. Ask for a new one.",
};
