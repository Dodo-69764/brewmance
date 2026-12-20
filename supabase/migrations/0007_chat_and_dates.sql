-- 0007: chat between matches, block and report, and real cafés for the first date.
-- Safe to run once on top of 0001 to 0006. Docs: docs/16-chat-and-dates.md.

-- ---------------------------------------------------------------------
-- 1. Messages. Only the two people in a match can read them. Every write goes
--    through the server (app/api/chat), which checks the match is still open,
--    so nobody can reply after an unmatch or a block.
-- ---------------------------------------------------------------------
create table messages (
  id          bigint generated always as identity primary key,
  match_id    uuid not null references matches (id) on delete cascade,
  sender_id   uuid references profiles (id) on delete cascade,  -- null for Brewmance's own notes
  kind        text not null default 'text' check (kind in ('text', 'ai', 'system')),
  body        text not null check (char_length(body) between 1 and 1000),
  created_at  timestamptz not null default now()
);
create index messages_match_idx on messages (match_id, id);

alter table messages enable row level security;
create policy "read messages of own matches" on messages for select to authenticated
  using (exists (
    select 1 from matches m
    where m.id = messages.match_id and (select auth.uid()) in (m.user_a, m.user_b)
  ));
-- No insert, update or delete policies: the server writes with the service role.

alter publication supabase_realtime add table messages;

-- ---------------------------------------------------------------------
-- 2. Block and report. Blocking also ends the match. The same pair is never
--    matched again anyway (matches_pair_once), so a block needs no change to matching.
-- ---------------------------------------------------------------------
create table blocks (
  blocker_id  uuid not null references profiles (id) on delete cascade,
  blocked_id  uuid not null references profiles (id) on delete cascade,
  match_id    uuid references matches (id) on delete set null,
  created_at  timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table reports (
  id           uuid primary key default gen_random_uuid(),
  reporter_id  uuid not null references profiles (id) on delete cascade,
  reported_id  uuid not null references profiles (id) on delete cascade,
  match_id     uuid references matches (id) on delete set null,
  reason_code  text not null check (reason_code in ('rude', 'inappropriate', 'fake', 'spam', 'unsafe', 'other')),
  details      text check (char_length(details) <= 1000),
  status       text not null default 'open' check (status in ('open', 'reviewed', 'closed')),
  created_at   timestamptz not null default now()
);

alter table blocks  enable row level security;
alter table reports enable row level security;
create policy "read own blocks" on blocks for select to authenticated using ((select auth.uid()) = blocker_id);
create policy "read own reports" on reports for select to authenticated using ((select auth.uid()) = reporter_id);

-- ---------------------------------------------------------------------
-- 3. Café slots: take and give back a table atomically, so two pairs can't
--    take the last table at the same moment.
-- ---------------------------------------------------------------------
create or replace function take_slot(p_slot uuid) returns boolean
language sql security definer set search_path = public as $$
  with taken as (
    update cafe_slots set booked_count = booked_count + 1
    where id = p_slot and booked_count < capacity and starts_at > now()
    returning 1
  )
  select exists (select 1 from taken)
$$;

create or replace function free_slot(p_slot uuid) returns void
language sql security definer set search_path = public as $$
  update cafe_slots set booked_count = greatest(booked_count - 1, 0) where id = p_slot
$$;

revoke all on function take_slot(uuid) from public, anon, authenticated;
revoke all on function free_slot(uuid) from public, anon, authenticated;
grant execute on function take_slot(uuid) to service_role;
grant execute on function free_slot(uuid) to service_role;

-- ---------------------------------------------------------------------
-- 4. Real cafés. They aren't partners yet (is_placeholder stays true), so the
--    app shows no discount until coupons arrive. The old "Demo Café" rows are
--    switched off, not deleted, in case a test booking points at them.
--    Sources for each café: docs/16-chat-and-dates.md.
-- ---------------------------------------------------------------------
update cafes set active = false where name like 'Demo Café%';

insert into cafes (name, city_id, area, address, maps_url, discount_percent, is_placeholder)
select v.name, c.id, v.area, v.address,
       'https://www.google.com/maps/search/?api=1&query=' || replace(v.name || ' ' || v.address || ' ' || v.city, ' ', '+'),
       15, true
from (values
  ('Mocca Coffee',                   'Islamabad',  'Kohsar Market',        'Kohsar Market, F-6/3'),
  ('Street 1 Café',                  'Islamabad',  'Kohsar Market',        'Kohsar Market, F-6/3'),
  ('Chaaye Khana',                   'Islamabad',  'F-6 Markaz',           'Super Market, F-6 Markaz'),
  ('Roasters Coffee House & Grill',  'Islamabad',  'F-7 Markaz',           'Jinnah Super Market, F-7 Markaz'),
  ('Loafology Bakery & Café',        'Islamabad',  'F-7 Markaz',           'Jinnah Super Market, F-7 Markaz'),
  ('The Coffee Bean & Tea Leaf',     'Rawalpindi', 'Bahria Town',          'Bahria Town'),
  ('Coffee Planet',                  'Rawalpindi', 'Bahria Town Phase 4',  'Civic Center, Bahria Town Phase 4'),
  ('Chaaye Khana',                   'Rawalpindi', 'Bahria Town Phase 5',  'Bahria Town Phase 5'),
  ('Mocca Coffee',                   'Rawalpindi', 'Bahria Town',          'Bahria Town'),
  ('Second Cup',                     'Lahore',     'Gulberg III',          'Gulberg III'),
  ('Chaaye Khana',                   'Lahore',     'MM Alam Road',         'Pearl One, MM Alam Road, Gulberg III'),
  ('Butlers Chocolate Café',         'Lahore',     'MM Alam Road',         'Fortune Mall, MM Alam Road, Gulberg III'),
  ('Mocca Coffee',                   'Lahore',     'DHA Phase 6',          'DHA Phase 6'),
  ('Coffee Planet',                  'Lahore',     'DHA Phase 6',          'DHA Phase 6'),
  ('Espresso',                       'Karachi',    'Zamzama',              '10th Commercial Lane, Zamzama, DHA Phase 5'),
  ('FLOC (For the Love of Coffee)',  'Karachi',    'Zamzama',              'Zamzama, DHA Phase 5'),
  ('Esquires Coffee',                'Karachi',    'Zamzama',              'Zamzama Commercial Lane, DHA Phase 5'),
  ('Xander''s',                      'Karachi',    'Clifton',              'Block 4, Clifton'),
  ('Coffee Wagera',                  'Karachi',    'DHA Phase 6',          'DHA Phase 6')
) as v(name, city, area, address)
join cities c on c.name = v.city;

-- Slots for the new cafés (11:00, 15:00 and 18:00 Pakistan time, the next 14 days).
select ensure_cafe_slots(14);
