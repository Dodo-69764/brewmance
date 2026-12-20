import { createServerClient } from "@supabase/ssr";
import { isProtected } from "@/lib/auth/next-step";
import { NextResponse, type NextRequest } from "next/server";

/** Refreshes the session cookie and sends signed-out visitors to /auth?next=<path>. */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list, headers) => {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
          Object.entries(headers).forEach(([k, v]) => response.headers.set(k, v));
        },
      },
    },
  );
  const { data } = await supabase.auth.getClaims();
  const { pathname, search } = request.nextUrl;
  if (!data?.claims && isProtected(pathname)) {
    const url = new URL("/auth", request.url);
    if (pathname !== "/start") url.searchParams.set("next", pathname + search);
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  }
  // The judges' brain view doesn't exist for anyone else: a real 404, not a "not allowed".
  if (pathname === "/match/brain" && data?.claims) {
    const { data: me } = await supabase.from("profiles").select("is_judge").eq("id", data.claims.sub).maybeSingle();
    if (!me?.is_judge) {
      const missing = NextResponse.rewrite(new URL("/match/brain/not-found", request.url));
      response.cookies.getAll().forEach((c) => missing.cookies.set(c));
      return missing;
    }
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|webp|ico)$).*)"],
};
