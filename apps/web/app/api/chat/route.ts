import { requireUserId, route } from "@/lib/api";
import { chatFor } from "@/lib/chat";

/** The chat with the current match (or a closed one, read-only). Never calls the AI. */
export const GET = route(async () => Response.json(await chatFor(await requireUserId())));
