import { requireUserId, route } from "@/lib/api";
import { currentMatch } from "@/lib/matching/run";

/** Everything /match shows: status, the latest run and the current match with its reveal. Never calls the AI. */
export const GET = route(async () => Response.json(await currentMatch(await requireUserId())));
