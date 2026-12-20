import "server-only";
import { connection } from "next/server";
import type { z } from "zod";
import { MlRejected, MlUnavailable } from "./ml";
import { supabaseServer } from "./supabase/server";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Wraps a route handler so every failure becomes `{ error }` with the right status. */
export function route<Args extends unknown[]>(handler: (...args: Args) => Promise<Response>) {
  return async (...args: Args) => {
    await connection(); // always run per request; outside the try so prerendering can bail out
    try {
      return await handler(...args);
    } catch (e) {
      if (e instanceof ApiError) return Response.json({ error: e.message }, { status: e.status });
      // Sign-ins are checked from the token alone, so a deleted account's token still works for up to an hour.
      // Its first write fails on the profiles → auth.users key: sign it out instead of showing an error.
      if (e instanceof Error && e.message.includes("profiles_id_fkey")) {
        await (await supabaseServer()).auth.signOut({ scope: "local" }).catch(() => {});
        return Response.json({ error: "This account no longer exists. Please sign in again." }, { status: 401 });
      }
      if (e instanceof MlRejected) return Response.json({ error: e.message }, { status: 422 });
      if (e instanceof MlUnavailable) {
        console.error("ML service:", e.message);
        return Response.json(
          { error: "Our photo checker is waking up. Try again in a minute." },
          { status: 503 },
        );
      }
      console.error(e);
      return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
    }
  };
}

export async function requireUserId() {
  const { data } = await (await supabaseServer()).auth.getClaims();
  if (!data?.claims.sub) throw new ApiError(401, "Please sign in");
  return data.claims.sub;
}

export async function readBody<T>(req: Request, schema: z.ZodType<T>): Promise<T> {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw new ApiError(400, parsed.error.issues[0]?.message ?? "Invalid request");
  return parsed.data;
}

/** Throws on a database error, otherwise returns the data. */
export function must<T>({ data, error }: { data: T; error: { message: string } | null }) {
  if (error) throw new Error(`Database: ${error.message}`);
  return data;
}
