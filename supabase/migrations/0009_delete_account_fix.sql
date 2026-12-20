-- 0009: deleting an account removes everything that points at it (docs/04-database.md, docs/12-auth.md).
-- Two foreign keys had no delete rule, so "Delete my profile" (and the admin delete) failed with
-- "Database error deleting user":
--   bookings.proposed_by  for anyone who ever suggested a café date
--   payments.match_id     when the other person in a match had a payment tied to it
-- Bookings belong to a match, which is deleted with either person anyway, so they go too.
-- A payment is the payer's record, so it stays and just forgets the match.

begin;

alter table bookings drop constraint bookings_proposed_by_fkey;
alter table bookings add constraint bookings_proposed_by_fkey
  foreign key (proposed_by) references profiles (id) on delete cascade;

alter table payments drop constraint payments_match_id_fkey;
alter table payments add constraint payments_match_id_fkey
  foreign key (match_id) references matches (id) on delete set null;

commit;
