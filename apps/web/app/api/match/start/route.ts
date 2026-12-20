import { requireUserId, route } from "@/lib/api";
import { startRun } from "@/lib/matching/run";

export const maxDuration = 30;

/** Step 1 of a match run: join the pool, then gate, score and shortlist (plain code). */
export const POST = route(async () => Response.json(await startRun(await requireUserId())));
