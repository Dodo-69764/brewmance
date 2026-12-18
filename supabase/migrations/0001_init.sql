-- =====================================================================
-- Brewmance · Team Cupid 2.0 · initial schema
-- Target: Supabase Postgres (pgvector available)
-- Rule: every computed result (face embeddings, verification outcomes,
-- Gemma output, match explanations) is stored the first time it is made,
-- next to the input it came from, so nothing is ever computed twice.
-- =====================================================================

create extension if not exists vector;
create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------
create type gender_t as enum ('male', 'female');

create type user_status_t as enum (
  'onboarding',   -- basics / photos / selfie not finished
  'blocked_age',  -- estimated age under 18: needs CNIC appeal (roadmap)
  'questions',    -- verified, answering quirky questions
  'waiting',      -- in the waiting pool, no active match
  'matched',      -- has one active match (proposed / accepted / booked)
  'on_cooldown',  -- rejected a match recently
  'dating',       -- last date went well
  'paused'        -- user paused their account
);

create type match_status_t as enum (
  'proposed', 'accepted', 'rejected', 'expired',
  'booked', 'completed_good', 'completed_bad', 'cancelled'
);

create type match_response_t as enum ('accept', 'reject');

create type match_trigger_t as enum ('signup', 'rejection', 'bad_date', 'cooldown_over', 'expired', 'manual');

create type booking_status_t as enum ('proposed', 'confirmed', 'cancelled', 'attended', 'no_show');

create type question_kind_t as enum ('pick_many', 'pick_one', 'free_text');

-- ---------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------
create or replace function set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------
-- Cities (only cities with partner cafés are offered)
-- ---------------------------------------------------------------------
create table cities (
  id      smallserial primary key,
  name    text not null unique,
  active  boolean not null default true
);

-- ---------------------------------------------------------------------
-- Profiles: one row per auth user
-- ---------------------------------------------------------------------
create table profiles (
  id                    uuid primary key references auth.users (id) on delete cascade,
  display_name          text not null,
  claimed_dob           date not null,
  gender                gender_t not null,
  seeking               gender_t not null,
  pref_age_min          smallint not null default 18 check (pref_age_min >= 18),
  pref_age_max          smallint not null default 40 check (pref_age_max <= 99),
  city_id               smallint not null references cities (id),
  city_verified         boolean not null default false,
  bio                   text,

  -- badges (copied from the latest verification for fast reads)
  badge_photo_verified  boolean not null default false,  -- selfie matched >= 2 photos
  badge_age_verified    boolean not null default false,  -- estimated age within ±5 of claimed

  status                user_status_t not null default 'onboarding',
  cooldown_until        timestamptz,

  is_demo               boolean not null default false,  -- team-made demo profile, shown with a "Demo profile" tag
  is_judge              boolean not null default false,  -- judge pass account
  signup_paid           boolean not null default false,  -- mock payment

  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),

  constraint pref_age_range check (pref_age_min <= pref_age_max)
);

create index profiles_pool_idx on profiles (status, city_id, gender, seeking);

create trigger profiles_updated_at before update on profiles
  for each row execute function set_updated_at();

-- 18+ only (trigger, because CHECK constraints must not depend on the current date)
create or replace function enforce_adult() returns trigger
language plpgsql as $$
begin
  if new.claimed_dob > (current_date - interval '18 years') then
    raise exception 'Brewmance is 18+ only';
  end if;
  return new;
end $$;

create trigger profiles_enforce_adult before insert or update of claimed_dob on profiles
  for each row execute function enforce_adult();

-- Current age from claimed DOB
create or replace function age_years(dob date) returns int
language sql stable as $$
  select extract(year from age(current_date, dob))::int
$$;

-- ---------------------------------------------------------------------
-- Photos: stored resized in the browser (display + thumb).
-- The face embedding is computed once at upload.
-- ---------------------------------------------------------------------
create table photos (
  id                     uuid primary key default gen_random_uuid(),
  user_id                uuid not null references profiles (id) on delete cascade,
  position               smallint not null check (position between 1 and 6),
  path_display           text not null,           -- photos/{uid}/{uuid}_1080.webp
  path_thumb             text not null,           -- photos/{uid}/{uuid}_320.webp
  face_found             boolean,
  faces_count            smallint,
  face_embedding         vector(512),             -- buffalo_sc (MobileFaceNet), L2-normalised
  face_model             text,                    -- e.g. 'buffalo_sc'
  signed_url             text,                    -- cached long-lived signed URL (display)
  signed_url_expires_at  timestamptz,
  created_at             timestamptz not null default now(),
  unique (user_id, position)
);

create index photos_user_idx on photos (user_id);

-- ---------------------------------------------------------------------
-- Verifications: every selfie attempt, with its scores (for debugging
-- and for "why did I fail?"). The selfie image itself is never stored.
-- ---------------------------------------------------------------------
create table verifications (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null references profiles (id) on delete cascade,
  similarities          jsonb not null default '{}'::jsonb,  -- { "<photo_id>": 0.53, ... }
  photos_matched        smallint not null default 0,
  face_threshold        real not null,
  est_age               real,
  est_gender            gender_t,
  claimed_age           smallint not null,
  age_delta             real,                                 -- est_age - claimed_age
  city_claimed          text,
  city_detected         text,
  city_match            boolean,
  photo_badge           boolean not null default false,       -- photos_matched >= 2
  age_badge             boolean not null default false,       -- |age_delta| <= 5 and est_age >= 18
  under18_flag          boolean not null default false,       -- est_age < 18 → blocked_age
  gender_mismatch_flag  boolean not null default false,       -- est_gender <> claimed gender (recorded, see open questions)
  model_version         text,
  created_at            timestamptz not null default now()
);

create index verifications_user_idx on verifications (user_id, created_at desc);

-- ---------------------------------------------------------------------
-- Quirky questions (content designed in the next session; placeholders seeded below)
-- ---------------------------------------------------------------------
create table question_bank (
  id              text primary key,                 -- slug, e.g. 'briefcase'
  kind            question_kind_t not null,
  prompt          text not null,
  options         jsonb,                            -- [{ "id": "umbrella", "label": "Umbrella", "emoji": "☂️" }, ...]
  min_picks       smallint,
  max_picks       smallint,
  sort_order      smallint not null default 0,
  version         smallint not null default 1,
  is_placeholder  boolean not null default true,
  active          boolean not null default true
);

create table answers (
  user_id      uuid not null references profiles (id) on delete cascade,
  question_id  text not null references question_bank (id),
  value        jsonb not null,                     -- ["umbrella","notebook"] or {"text": "..."}
  answered_at  timestamptz not null default now(),
  primary key (user_id, question_id)
);

-- ---------------------------------------------------------------------
-- Personalities: Gemma's vibe profile + text embedding.
-- Regenerated ONLY if answers_hash or prompt_version changes.
-- ---------------------------------------------------------------------
create table personalities (
  user_id          uuid primary key references profiles (id) on delete cascade,
  summary          text not null,                  -- short human-readable vibe profile
  traits           jsonb not null default '{}'::jsonb,  -- structured output from Gemma
  embedding        vector(768),                    -- EmbeddingGemma of the summary/traits text
  answers_hash     text not null,                  -- sha256 of canonical answers JSON
  prompt_version   text not null,
  llm_model        text not null,
  embed_model      text not null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index personalities_embedding_idx on personalities
  using hnsw (embedding vector_cosine_ops);

create trigger personalities_updated_at before update on personalities
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------
-- Matches: user_a < user_b always, so each pair is stored once.
-- ---------------------------------------------------------------------
create table matches (
  id            uuid primary key default gen_random_uuid(),
  user_a        uuid not null references profiles (id) on delete cascade,
  user_b        uuid not null references profiles (id) on delete cascade,
  score         real not null,
  why_text      text,                              -- Gemma: "why you two might click"
  icebreakers   jsonb,                             -- Gemma: ["...", "..."]
  status        match_status_t not null default 'proposed',
  a_response    match_response_t,
  b_response    match_response_t,
  trigger       match_trigger_t not null,
  algo_version  text not null default 'v0-cosine',
  created_at    timestamptz not null default now(),
  responded_at  timestamptz,
  closed_at     timestamptz,
  constraint matches_order check (user_a < user_b)
);

create index matches_user_a_idx on matches (user_a, status);
create index matches_user_b_idx on matches (user_b, status);
create unique index matches_pair_once on matches (user_a, user_b);  -- never re-match the same pair

-- One active match per person
create or replace function enforce_single_active_match() returns trigger
language plpgsql as $$
begin
  if new.status in ('proposed', 'accepted', 'booked') then
    if exists (
      select 1 from matches m
      where m.id <> new.id
        and m.status in ('proposed', 'accepted', 'booked')
        and (m.user_a in (new.user_a, new.user_b) or m.user_b in (new.user_a, new.user_b))
    ) then
      raise exception 'A user can only have one active match';
    end if;
  end if;
  return new;
end $$;

create trigger matches_single_active before insert or update of status on matches
  for each row execute function enforce_single_active_match();

-- ---------------------------------------------------------------------
-- Match feedback: rejection reasons and post-date feedback
-- ---------------------------------------------------------------------
create table match_feedback (
  id          uuid primary key default gen_random_uuid(),
  match_id    uuid not null references matches (id) on delete cascade,
  user_id     uuid not null references profiles (id) on delete cascade,
  stage       text not null check (stage in ('rejection', 'post_date')),
  went_well   boolean,                             -- post_date only
  reason      text,                                -- free text: "why didn't you like them?"
  created_at  timestamptz not null default now(),
  unique (match_id, user_id, stage)
);

-- ---------------------------------------------------------------------
-- Cafés, slots, bookings
-- ---------------------------------------------------------------------
create table cafes (
  id                uuid primary key default gen_random_uuid(),
  name              text not null,
  city_id           smallint not null references cities (id),
  area              text,
  address           text,
  maps_url          text,
  discount_percent  smallint not null default 15 check (discount_percent between 0 and 100),
  is_placeholder    boolean not null default true,  -- true until a real partnership exists
  active            boolean not null default true
);

create table cafe_slots (
  id            uuid primary key default gen_random_uuid(),
  cafe_id       uuid not null references cafes (id) on delete cascade,
  starts_at     timestamptz not null,
  duration_min  smallint not null default 60,
  capacity      smallint not null default 2,       -- tables reserved for Brewmance pairs
  booked_count  smallint not null default 0,
  check (booked_count <= capacity)
);

create index cafe_slots_cafe_time_idx on cafe_slots (cafe_id, starts_at);

create table bookings (
  id            uuid primary key default gen_random_uuid(),
  match_id      uuid not null references matches (id) on delete cascade,
  slot_id       uuid not null references cafe_slots (id),
  proposed_by   uuid not null references profiles (id),
  status        booking_status_t not null default 'proposed',
  voucher_code  text unique,                       -- generated on confirm, e.g. 'BREW-7K3Q'
  confirmed_at  timestamptz,
  created_at    timestamptz not null default now()
);

create unique index bookings_one_active_per_match on bookings (match_id)
  where status in ('proposed', 'confirmed');

-- ---------------------------------------------------------------------
-- Mock payments (nothing is charged in the 72-hour build)
-- ---------------------------------------------------------------------
create table payments (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references profiles (id) on delete cascade,
  kind        text not null check (kind in ('signup', 'match')),
  amount_pkr  integer not null,
  match_id    uuid references matches (id),
  status      text not null default 'mock_paid',
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Judge passes (redeemed server-side with the service role)
-- ---------------------------------------------------------------------
create table judge_passes (
  code        text primary key,
  label       text,
  uses_left   integer not null default 20,
  expires_at  timestamptz
);

-- =====================================================================
-- Matching helper (placeholder scoring v0: cosine similarity only).
-- The real algorithm is designed in the next session; keep the hard
-- filters, replace the score.
-- =====================================================================
create or replace function find_candidates(p_user uuid, p_limit int default 5)
returns table (candidate_id uuid, score real)
language sql stable security definer set search_path = public as $$
  with me as (
    select p.*, age_years(p.claimed_dob) as age, pe.embedding
    from profiles p
    join personalities pe on pe.user_id = p.id
    where p.id = p_user
  )
  select c.id as candidate_id,
         (1 - (pc.embedding <=> me.embedding))::real as score
  from me
  join profiles c on c.id <> me.id
  join personalities pc on pc.user_id = c.id
  where c.status = 'waiting'
    and c.city_id = me.city_id
    and c.gender = me.seeking
    and c.seeking = me.gender
    and age_years(c.claimed_dob) between me.pref_age_min and me.pref_age_max
    and me.age between c.pref_age_min and c.pref_age_max
    -- verified people only (judges and demo profiles count as verified)
    and (c.badge_photo_verified or c.is_demo or c.is_judge)
    -- demo profiles are never matched with each other
    and not (me.is_demo and c.is_demo)
    -- judges are only matched with demo profiles
    and (not me.is_judge or c.is_demo)
    and (not c.is_judge or me.is_demo)
    -- never re-match a pair
    and not exists (
      select 1 from matches m
      where m.user_a = least(me.id, c.id) and m.user_b = greatest(me.id, c.id)
    )
  order by pc.embedding <=> me.embedding
  limit p_limit
$$;

revoke all on function find_candidates(uuid, int) from public, anon, authenticated;

-- =====================================================================
-- Row-level security
-- Writes to verifications, personalities, matches, bookings, payments
-- and judge_passes go through the Next.js server with the service role.
-- =====================================================================
alter table cities          enable row level security;
alter table profiles        enable row level security;
alter table photos          enable row level security;
alter table verifications   enable row level security;
alter table question_bank   enable row level security;
alter table answers         enable row level security;
alter table personalities   enable row level security;
alter table matches         enable row level security;
alter table match_feedback  enable row level security;
alter table cafes           enable row level security;
alter table cafe_slots      enable row level security;
alter table bookings        enable row level security;
alter table payments        enable row level security;
alter table judge_passes    enable row level security;

-- Is p_other my current or past match partner?
create or replace function is_match_partner(p_other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from matches m
    where (m.user_a = auth.uid() and m.user_b = p_other)
       or (m.user_b = auth.uid() and m.user_a = p_other)
  )
$$;

-- Public reference data
create policy "read cities"        on cities        for select to authenticated using (true);
create policy "read questions"     on question_bank for select to authenticated using (active);
create policy "read cafes"         on cafes         for select to authenticated using (active);
create policy "read cafe slots"    on cafe_slots    for select to authenticated using (true);

-- Profiles
create policy "read own or partner profile" on profiles for select to authenticated
  using (id = auth.uid() or is_match_partner(id));
create policy "insert own profile" on profiles for insert to authenticated
  with check (id = auth.uid() and not is_demo and not is_judge);
-- On insert the client may set only the basics; badges/status/flags keep their defaults.
revoke insert on profiles from authenticated;
grant insert (id, display_name, claimed_dob, gender, seeking, pref_age_min, pref_age_max, city_id, bio)
  on profiles to authenticated;
-- DOB, gender, seeking and city cannot be edited by the user after sign-up (no update grant below).
-- Badges, status, flags and cooldown are changed by the server only.
-- The client may edit only the safe fields, via this column-level grant:
create policy "update own profile" on profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
revoke update on profiles from authenticated;
grant update (display_name, bio, pref_age_min, pref_age_max) on profiles to authenticated;

-- Photos
create policy "read own or partner photos" on photos for select to authenticated
  using (user_id = auth.uid() or is_match_partner(user_id));
create policy "delete own photos" on photos for delete to authenticated
  using (user_id = auth.uid());

-- Verifications (read own only)
create policy "read own verifications" on verifications for select to authenticated
  using (user_id = auth.uid());

-- Answers (own only, client writes allowed)
create policy "read own answers"   on answers for select to authenticated using (user_id = auth.uid());
create policy "insert own answers" on answers for insert to authenticated with check (user_id = auth.uid());
create policy "update own answers" on answers for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Personalities (own + match partner can read)
create policy "read own or partner personality" on personalities for select to authenticated
  using (user_id = auth.uid() or is_match_partner(user_id));

-- Matches (participants)
create policy "read own matches" on matches for select to authenticated
  using (auth.uid() in (user_a, user_b));

-- Match feedback (own)
create policy "read own feedback" on match_feedback for select to authenticated
  using (user_id = auth.uid());

-- Bookings (participants of the match)
create policy "read own bookings" on bookings for select to authenticated
  using (exists (select 1 from matches m where m.id = match_id and auth.uid() in (m.user_a, m.user_b)));

-- Payments (own)
create policy "read own payments" on payments for select to authenticated
  using (user_id = auth.uid());

-- judge_passes: no policies → only the service role can read/write.

-- =====================================================================
-- Storage: private bucket for photos. Path: {uid}/{uuid}_{size}.webp
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 2097152, array['image/webp', 'image/jpeg'])
on conflict (id) do nothing;

create policy "upload own photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "read own photos" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "delete own photos" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
-- Partners see each other's photos through long-lived signed URLs made by the server.

-- =====================================================================
-- Realtime: match and booking updates are pushed to the two participants
-- =====================================================================
alter publication supabase_realtime add table matches, bookings;

-- =====================================================================
-- Seed data
-- =====================================================================
insert into cities (name) values ('Karachi'), ('Lahore'), ('Islamabad'), ('Rawalpindi');

-- Placeholder cafés (clearly marked; replace with real partners)
insert into cafes (name, city_id, area, discount_percent, is_placeholder)
select v.name, c.id, v.area, v.discount, true
from (values
  ('Demo Café · Clifton',     'Karachi',    'Clifton',     15),
  ('Demo Café · DHA',         'Karachi',    'DHA Phase 6', 15),
  ('Demo Café · Gulberg',     'Lahore',     'Gulberg',     15),
  ('Demo Café · F-7',         'Islamabad',  'F-7 Markaz',  20),
  ('Demo Café · Blue Area',   'Islamabad',  'Blue Area',   15),
  ('Demo Café · Saddar',      'Rawalpindi', 'Saddar',      15)
) as v(name, city, area, discount)
join cities c on c.name = v.city;

-- Slots for the next 7 days at 11:00, 15:00, 18:00 Pakistan time (UTC+5)
insert into cafe_slots (cafe_id, starts_at)
select cf.id,
       (date_trunc('day', now() at time zone 'Asia/Karachi') + make_interval(days => d, hours => h))
         at time zone 'Asia/Karachi'
from cafes cf
cross join generate_series(1, 7) as d
cross join (values (11), (15), (18)) as t(h);

-- Placeholder questions: the real set is designed in the next session
insert into question_bank (id, kind, prompt, options, min_picks, max_picks, sort_order, is_placeholder) values
('briefcase', 'pick_many',
 'You''re handed an empty briefcase for a mystery trip. Pick 5 things to pack.',
 '[{"id":"umbrella","label":"Umbrella"},{"id":"notebook","label":"Notebook"},{"id":"camera","label":"Film camera"},
   {"id":"chai_flask","label":"Flask of chai"},{"id":"novel","label":"A novel"},{"id":"speaker","label":"Bluetooth speaker"},
   {"id":"first_aid","label":"First-aid kit"},{"id":"cards","label":"Deck of cards"},{"id":"sketchbook","label":"Sketchbook"},
   {"id":"powerbank","label":"Power bank"},{"id":"snacks","label":"Snacks for everyone"},{"id":"map","label":"Paper map"},
   {"id":"journal","label":"Journal"},{"id":"football","label":"Football"},{"id":"headphones","label":"Headphones"},
   {"id":"perfume","label":"Perfume"},{"id":"laptop","label":"Laptop"},{"id":"plant","label":"Tiny plant"},
   {"id":"tea_set","label":"Travel tea set"},{"id":"swiss_knife","label":"Swiss army knife"}]'::jsonb,
 5, 5, 1, true),
('first_date_topic', 'free_text',
 'Name one thing you''d happily talk about for an hour on a first date: a recent movie, a topic you feel strongly about, anything.',
 null, null, null, 2, true);

-- Judge pass (change the code before the demo)
insert into judge_passes (code, label, uses_left, expires_at)
values ('CUPID-JUDGE-2026', 'Banao Express judges', 50, now() + interval '14 days');
