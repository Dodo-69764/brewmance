import "server-only";
// The first date (docs/16-chat-and-dates.md): one person suggests a café and a time, the other
// confirms or turns it down. Demo profiles say yes at once. Coupons come later, so nothing is
// paid and no voucher is made yet. Every step leaves a note in the chat.
import { ApiError, must } from "./api";
import { dropBooking, note, PK_TIME } from "./chat";
import { supabaseAdmin } from "./supabase/admin";
import type { Database } from "./supabase/types";

type Db = ReturnType<typeof supabaseAdmin>;
type Match = Database["public"]["Tables"]["matches"]["Row"];

const DAYS = 7;
const LEAD_MS = 2 * 3600_000; // no slot that starts within two hours

async function openMatch(db: Db, userId: string): Promise<Match> {
  const m = must(await db.from("matches").select("*").or(`user_a.eq.${userId},user_b.eq.${userId}`).in("status", ["accepted", "booked"]).maybeSingle());
  if (!m) throw new ApiError(409, "Café dates open once you both say yes.");
  return m;
}

const first = (name: string) => name.replace(/\s*\(.*\)$/, "").split(" ")[0];

async function current(db: Db, matchId: string) {
  const b = must(await db.from("bookings").select("*").eq("match_id", matchId).in("status", ["proposed", "confirmed"]).maybeSingle());
  if (!b) return null;
  const slot = must(await db.from("cafe_slots").select("starts_at, duration_min, cafe_id").eq("id", b.slot_id).single())!;
  const cafe = must(await db.from("cafes").select("id, name, area, address, maps_url").eq("id", slot.cafe_id).single())!;
  return { ...b, slot, cafe };
}

/** The café screen: the cafés in their city with open times, and the booking if there is one. */
export async function bookingFor(userId: string) {
  const db = supabaseAdmin();
  const m = await openMatch(db, userId);
  const otherId = m.user_a === userId ? m.user_b : m.user_a;
  const [me, them] = await Promise.all([
    db.from("profiles").select("city_id").eq("id", userId).single().then(must),
    db.from("profiles").select("display_name, is_demo").eq("id", otherId).single().then(must),
  ]);
  must(await db.rpc("ensure_cafe_slots", { p_days: DAYS + 1 }));
  const city = must(await db.from("cities").select("name").eq("id", me!.city_id).single())!;
  const cafes = must(await db.from("cafes").select("id, name, area, address, maps_url").eq("city_id", me!.city_id).eq("active", true).order("area").order("name"))!;
  const from = new Date(Date.now() + LEAD_MS).toISOString();
  const to = new Date(Date.now() + DAYS * 86_400_000).toISOString();
  const slots = cafes.length
    ? must(await db.from("cafe_slots").select("id, cafe_id, starts_at, capacity, booked_count").in("cafe_id", cafes.map((c) => c.id)).gte("starts_at", from).lte("starts_at", to).order("starts_at"))!
    : [];
  const b = await current(db, m.id);
  return {
    other: { name: first(them!.display_name), is_demo: them!.is_demo },
    city: city.name,
    cafes: cafes.map((c) => ({ ...c, slots: slots.filter((s) => s.cafe_id === c.id && s.booked_count < s.capacity).map((s) => ({ id: s.id, starts_at: s.starts_at })) })),
    booking: b && {
      id: b.id,
      status: b.status as "proposed" | "confirmed",
      mine: b.proposed_by === userId,
      starts_at: b.slot.starts_at,
      minutes: b.slot.duration_min,
      cafe: b.cafe,
    },
  };
}

/** Suggests a café and time. Replaces an earlier suggestion; a confirmed date has to be cancelled first. */
export async function propose(userId: string, slotId: string) {
  const db = supabaseAdmin();
  const m = await openMatch(db, userId);
  const now = await current(db, m.id);
  if (now?.status === "confirmed") throw new ApiError(409, "Your date is already booked. Cancel it first to pick another.");
  const slot = must(await db.from("cafe_slots").select("id, starts_at, cafe_id").eq("id", slotId).maybeSingle());
  if (!slot || Date.parse(slot.starts_at) < Date.now() + LEAD_MS) throw new ApiError(400, "That time isn't available. Pick another.");
  const cafe = must(await db.from("cafes").select("name, area, city_id, active").eq("id", slot.cafe_id).single())!;
  const me = must(await db.from("profiles").select("display_name, city_id").eq("id", userId).single())!;
  if (!cafe.active || cafe.city_id !== me.city_id) throw new ApiError(400, "Pick a café in your city.");
  if (now) await dropBooking(db, m.id);
  if (!must(await db.rpc("take_slot", { p_slot: slotId }))) throw new ApiError(409, "Someone just took that table. Pick another time.");
  const booking = must(await db.from("bookings").insert({ match_id: m.id, slot_id: slotId, proposed_by: userId, status: "proposed" }).select("id").single())!;
  const when = PK_TIME.format(new Date(slot.starts_at));
  await note(db, m.id, `${first(me.display_name)} suggested ${cafe.name}, ${cafe.area} on ${when}.`);

  const otherId = m.user_a === userId ? m.user_b : m.user_a;
  const them = must(await db.from("profiles").select("display_name, is_demo").eq("id", otherId).single())!;
  if (them.is_demo) await confirm(db, m.id, booking.id, `${first(them.display_name)} said yes. See you at ${cafe.name} on ${when}!`);
  return bookingFor(userId);
}

async function confirm(db: Db, matchId: string, bookingId: string, text: string) {
  must(await db.from("bookings").update({ status: "confirmed", confirmed_at: new Date().toISOString() }).eq("id", bookingId));
  must(await db.from("matches").update({ status: "booked" }).eq("id", matchId));
  await note(db, matchId, text);
}

/** The other person's answer to a suggestion. */
export async function respondBooking(userId: string, accept: boolean) {
  const db = supabaseAdmin();
  const m = await openMatch(db, userId);
  const b = await current(db, m.id);
  if (!b || b.status !== "proposed") throw new ApiError(409, "There's no suggestion waiting for you.");
  if (b.proposed_by === userId) throw new ApiError(409, "Waiting for your match to answer.");
  const me = first(must(await db.from("profiles").select("display_name").eq("id", userId).single())!.display_name);
  if (accept) await confirm(db, m.id, b.id, `${me} said yes. See you at ${b.cafe.name} on ${PK_TIME.format(new Date(b.slot.starts_at))}!`);
  else {
    await dropBooking(db, m.id);
    await note(db, m.id, `${me} can't make ${b.cafe.name} at that time. Suggest another one?`);
  }
  return bookingFor(userId);
}

/** Either person can call off a suggestion or a booked date. The match and chat stay open. */
export async function cancelBooking(userId: string) {
  const db = supabaseAdmin();
  const m = await openMatch(db, userId);
  const b = await current(db, m.id);
  if (!b) throw new ApiError(409, "There's nothing booked.");
  await dropBooking(db, m.id);
  if (m.status === "booked") must(await db.from("matches").update({ status: "accepted" }).eq("id", m.id));
  const me = first(must(await db.from("profiles").select("display_name").eq("id", userId).single())!.display_name);
  await note(db, m.id, `${me} called off ${b.cafe.name}. You can pick another time together.`);
  return bookingFor(userId);
}
