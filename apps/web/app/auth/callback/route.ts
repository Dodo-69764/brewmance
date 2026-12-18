import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const { error } = code
    ? await (await supabaseServer()).auth.exchangeCodeForSession(code)
    : { error: true };
  return NextResponse.redirect(new URL(error ? "/auth?error=1" : "/start", req.url));
}
