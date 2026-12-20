-- Brewmance 0006: matching v1 (docs/06-matching.md)
-- The gate (who may be matched at all), the signal map, signals and the match breakdown.
-- Scoring is done in code (apps/web/lib/matching); the database only says who is allowed.

-- ---------------------------------------------------------------------
-- 1. Ages in Pakistan time.
--    The database runs on UTC, so on someone's birthday age_years() was five hours late
--    and the 18+ check five hours early. Pakistan has no daylight saving.
create or replace function today_pk() returns date
language sql stable as $$
  select (now() at time zone 'Asia/Karachi')::date
$$;

create or replace function age_years(dob date) returns int
language sql stable as $$
  select extract(year from age(today_pk(), dob))::int
$$;

create or replace function enforce_adult() returns trigger
language plpgsql as $$
begin
  if new.claimed_dob is null or new.claimed_dob > (today_pk() - interval '18 years') then
    raise exception 'Brewmance is 18+ only';
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------
-- 2. When someone joined the waiting pool. Our fairness rule: of two close
--    candidates, the one who has waited longer goes first.
alter table profiles add column waiting_since timestamptz;

create or replace function set_waiting_since() returns trigger
language plpgsql as $$
begin
  if new.status = 'waiting' then
    if tg_op = 'INSERT' or old.status is distinct from 'waiting' then
      new.waiting_since := now();
    end if;
  else
    new.waiting_since := null;
  end if;
  return new;
end $$;

create trigger profiles_waiting_since before insert or update of status on profiles
  for each row execute function set_waiting_since();

update profiles set waiting_since = updated_at where status = 'waiting';

-- ---------------------------------------------------------------------
-- 3. Signals. The signal map says which tags each card and answer drops. The AI
--    builds it once before launch (scripts/build_signal_map.mjs); sign-up only looks it up.
create table signal_map (
  map_version  text not null,
  source       text not null check (source in ('flag', 'item', 'scene', 'phone', 'jar', 'second_date', 'plant')),
  card_id      text not null,
  answer       text not null default '',   -- 'green' / 'red', an action or reply, an item id; '' when the card is the answer
  tag          text not null,
  weight       real not null check (weight between -1 and 1),
  reason       text not null,
  primary key (map_version, source, card_id, answer, tag)
);
alter table signal_map enable row level security;
revoke all on signal_map from anon, authenticated;

-- Each person's pooled and AI-refined signals (lib/matching/signals.ts).
alter table personalities add column signals jsonb;

-- A match can read the other person's vibe profile, but never their signals,
-- embedding or answers hash.
revoke select on personalities from anon, authenticated;
grant select (user_id, summary, traits, llm_model, prompt_version, created_at, updated_at)
  on personalities to authenticated;

-- ---------------------------------------------------------------------
-- 4. The gate. Every check must pass in both directions. When in doubt, exclude.
create or replace function meets_must_haves(p_me uuid, p_other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select (not 'height' = any (m.must_haves)
            or coalesce(o.height_cm between m.pref_height_min and m.pref_height_max, false))
       and (not 'education' = any (m.must_haves)     -- the same level or higher
            or coalesce(array_position(l.levels, o.education) >= array_position(l.levels, m.education), false))
       -- "Same religion" means nothing for "another religion" or "prefer not to say".
       and (not 'religion' = any (m.must_haves)
            or coalesce(m.religion not in ('other', 'unsaid') and o.religion = m.religion, false))
       and (not 'languages' = any (m.must_haves) or coalesce(o.languages && m.languages, false))
       and (not 'goal' = any (m.must_haves) or coalesce(o.goal = m.goal, false))
    from profile_details m
    cross join (select array['school', 'intermediate', 'bachelors', 'masters', 'doctorate'] as levels) l
    left join profile_details o on o.user_id = p_other
    where m.user_id = p_me
  ), true)
$$;
revoke all on function meets_must_haves(uuid, uuid) from public, anon, authenticated;

-- Whether matching needs the Photo verified badge. Off while testing (docs/06-matching.md);
-- switch it back on with a new migration that returns true.
create or replace function require_photo_badge() returns boolean
language sql immutable as $$ select false $$;

-- Is this person ready to be matched at all?
create or replace function matchable(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from profiles p
    join cities ci on ci.id = p.city_id and ci.active
    join profile_details d on d.user_id = p.id
    join personalities pe on pe.user_id = p.id
    where p.id = p_user
      and p.status = 'waiting'
      and (p.cooldown_until is null or p.cooldown_until <= now())
      and age_years(p.claimed_dob) >= 18
      and (not require_photo_badge() or p.badge_photo_verified or p.is_demo or p.is_judge)
      -- A finished vibe profile: not the placeholder, with an embedding and signals.
      and pe.llm_model <> 'template' and pe.embedding is not null and pe.signals is not null
      and not exists (
        select 1 from matches m
        where m.status in ('proposed', 'accepted', 'booked') and p.id in (m.user_a, m.user_b)
      )
  )
$$;
revoke all on function matchable(uuid) from public, anon, authenticated;

-- Every eligible candidate for p_user. No scoring and no limit: scoring is in code.
create or replace function gate_candidates(p_user uuid) returns table (candidate_id uuid)
language sql stable security definer set search_path = public as $$
  select c.id
  from profiles me
  join profiles c on c.id <> me.id
  where me.id = p_user
    and matchable(me.id)
    and matchable(c.id)
    and c.gender = me.seeking and me.gender = c.seeking
    and c.city_id = me.city_id
    and age_years(c.claimed_dob) between me.pref_age_min and me.pref_age_max
    and age_years(me.claimed_dob) between c.pref_age_min and c.pref_age_max
    and not (me.is_demo and c.is_demo)
    and (not me.is_judge or c.is_demo)
    and (not c.is_judge or me.is_demo)
    -- Never the same pair twice, in either order and with any outcome.
    and not exists (
      select 1 from matches m
      where m.user_a = least(me.id, c.id) and m.user_b = greatest(me.id, c.id)
    )
    and meets_must_haves(me.id, c.id)
    and meets_must_haves(c.id, me.id)
$$;
revoke all on function gate_candidates(uuid) from public, anon, authenticated;
grant execute on function gate_candidates(uuid) to service_role;

-- ---------------------------------------------------------------------
-- 5. The match and its breakdown.
-- The breakdown holds both people's signals, so it lives in its own table that no
-- browser can read. (matches is in the Realtime publication, which would send every column.)
create table match_breakdowns (
  match_id    uuid primary key references matches (id) on delete cascade,
  breakdown   jsonb not null,
  created_at  timestamptz not null default now()
);
alter table match_breakdowns enable row level security;
revoke all on match_breakdowns from anon, authenticated;

-- What the AI wrote for the reveal, once per match: cards, "why you two", icebreakers.
alter table matches add column reveal jsonb;

-- Creates a match only if the gate still allows it, while both people are locked,
-- so someone taken a second ago can't be matched twice.
create or replace function create_match(
  p_user uuid, p_other uuid, p_score real, p_trigger match_trigger_t, p_algo text, p_breakdown jsonb
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
begin
  perform 1 from profiles where id in (p_user, p_other) order by id for update;
  if not exists (select 1 from gate_candidates(p_user) g where g.candidate_id = p_other) then
    raise exception 'no longer available' using errcode = 'P0001', hint = 'gate';
  end if;
  insert into matches (user_a, user_b, score, trigger, algo_version)
  values (least(p_user, p_other), greatest(p_user, p_other), p_score, p_trigger, p_algo)
  returning id into v_id;
  insert into match_breakdowns (match_id, breakdown) values (v_id, p_breakdown);
  update profiles set status = 'matched' where id in (p_user, p_other);
  return v_id;
end $$;
revoke all on function create_match(uuid, uuid, real, match_trigger_t, text, jsonb) from public, anon, authenticated;
grant execute on function create_match(uuid, uuid, real, match_trigger_t, text, jsonb) to service_role;

-- ---------------------------------------------------------------------
-- 6. One press of "Find my match", run as small steps so no request runs long.
create table match_runs (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references profiles (id) on delete cascade,
  trigger      match_trigger_t not null,
  step         text not null default 'scored' check (step in ('scored', 'picked', 'done', 'waiting', 'failed')),
  state        jsonb not null default '{}'::jsonb,   -- shortlist, scores, timings. Never religion or political text
  match_id     uuid references matches (id) on delete set null,
  started_at   timestamptz not null default now(),
  finished_at  timestamptz
);
create index match_runs_user on match_runs (user_id, started_at desc);
alter table match_runs enable row level security;
revoke all on match_runs from anon, authenticated;

-- ---------------------------------------------------------------------
-- 7. Why someone said "Not for me", as a button, so each reason points at a layer to tune.
alter table match_feedback add column reason_code text
  check (reason_code in ('no_click', 'too_different', 'not_my_type', 'schedule', 'other'));
