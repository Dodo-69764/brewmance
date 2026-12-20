import { requireUserId, route } from "@/lib/api";
import { cancelBooking } from "@/lib/booking";

/** Calls off the suggestion or the booked date. The match stays. */
export const POST = route(async () => Response.json(await cancelBooking(await requireUserId())));
