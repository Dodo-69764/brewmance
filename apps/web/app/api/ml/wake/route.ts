import { requireUserId, route } from "@/lib/api";
import { mlHealth } from "@/lib/ml";

export const maxDuration = 30;

/** Called when the photo and selfie screens open, because the Space sleeps when idle. */
export const POST = route(async () => {
  await requireUserId();
  return Response.json({ ready: await mlHealth() });
});
