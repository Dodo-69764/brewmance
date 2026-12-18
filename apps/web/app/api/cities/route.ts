import { must, route } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";

/** Public: judges choose a city before they have a session. */
export const GET = route(async () => {
  return Response.json(
    must(await supabaseAdmin().from("cities").select("id, name").eq("active", true).order("name")),
  );
});
