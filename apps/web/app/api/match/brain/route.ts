import { requireUserId, route } from "@/lib/api";
import { brainFor } from "@/lib/matching/run";

/** Judges only (checked on the server; everyone else gets a 404): the saved breakdown of their match. No AI, no recomputing. */
export const GET = route(async () => Response.json(await brainFor(await requireUserId())));
