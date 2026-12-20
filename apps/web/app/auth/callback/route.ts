import { NextResponse, type NextRequest } from "next/server";
import { loadStep } from "@/lib/auth/load-step";
import { destination, RESET_PATH, safeNext } from "@/lib/auth/next-step";
import { supabaseServer } from "@/lib/supabase/server";

/** Finishes Google sign-in and password reset links, then resumes at the right step. */
export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const next = safeNext(params.get("next"));
  const to = (path: string) => NextResponse.redirect(new URL(path, req.url));
  const fail = () => {
    if (next === RESET_PATH) return to("/auth/forgot?error=link");
    return to(`/auth?error=${params.get("error") === "access_denied" ? "cancelled" : "failed"}`);
  };
  const { auth } = await supabaseServer();
  const code = params.get("code");
  const token_hash = params.get("token_hash"); // reset links from a custom email template
  if (!code && !token_hash) return fail();
  try {
    const { data, error } = code
      ? await auth.exchangeCodeForSession(code)
      : await auth.verifyOtp({ type: "recovery", token_hash: token_hash! });
    if (error || !data.user) return fail();
    return to(token_hash ? RESET_PATH : destination(await loadStep(data.user.id), next));
  } catch (e) {
    console.error("Auth callback:", e instanceof Error ? e.message : "unknown error");
    return fail();
  }
}
