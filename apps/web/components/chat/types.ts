// What /api/chat and /api/booking return (lib/chat.ts, lib/booking.ts). Types only: safe in the browser.
export type Msg = { id: number; match_id: string; sender_id: string | null; kind: "text" | "ai" | "system"; body: string; created_at: string };
export type Chat = {
  match_id: string;
  open: boolean;
  closed: null | "you_blocked" | "you_unmatched" | "they_ended";
  booked: boolean;
  other: { id: string; name: string; age: number; photo: string | null; is_demo: boolean };
  icebreakers: string[];
  ai_left: number | null;
  messages: Msg[];
};
export type BookingState = {
  other: { name: string; is_demo: boolean };
  city: string;
  cafes: { id: string; name: string; area: string | null; address: string | null; maps_url: string | null; slots: { id: string; starts_at: string }[] }[];
  booking: null | { id: string; status: "proposed" | "confirmed"; mine: boolean; starts_at: string; minutes: number; cafe: { id: string; name: string; area: string | null; address: string | null; maps_url: string | null } };
};

