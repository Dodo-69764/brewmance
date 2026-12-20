import { requireUserId, route } from "@/lib/api";
import { bookingFor } from "@/lib/booking";

/** Cafés in the person's city with open times, and the current booking. */
export const GET = route(async () => Response.json(await bookingFor(await requireUserId())));
