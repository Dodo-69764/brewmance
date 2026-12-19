-- Brewmance 0003: connection points (docs/14-connection-points.md)

-- 1. Hard points: facts about a person, plus the ones their match must share.
--    Includes religion, so no browser role can read it. The server returns only your own row.
create table profile_details (
  user_id          uuid primary key references profiles (id) on delete cascade,
  height_cm        smallint not null check (height_cm between 120 and 230),
  education        text not null,
  occupation       text not null check (char_length(occupation) between 2 and 60),
  religion         text not null,                 -- may be 'unsaid'
  languages        text[] not null check (cardinality(languages) between 1 and 12),
  goal             text not null,
  must_haves       text[] not null default '{}'
                   check (must_haves <@ array['height', 'education', 'religion', 'languages', 'goal']),
  pref_height_min  smallint,                      -- only when 'height' is a must-have
  pref_height_max  smallint,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint pref_height_range check (
    not ('height' = any (must_haves))
    or (pref_height_min is not null and pref_height_max is not null and pref_height_min <= pref_height_max)
  )
);
create trigger profile_details_updated_at before update on profile_details
  for each row execute function set_updated_at();
alter table profile_details enable row level security;
revoke all on profile_details from anon, authenticated;

-- 2. Does p_other have everything p_me marked as a must-have?
--    Someone who hasn't filled in a point can't meet a must-have for it.
create or replace function meets_must_haves(p_me uuid, p_other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select (not 'height' = any (m.must_haves)
            or coalesce(o.height_cm between m.pref_height_min and m.pref_height_max, false))
       and (not 'education' = any (m.must_haves)     -- the same level or higher
            or coalesce(array_position(l.levels, o.education) >= array_position(l.levels, m.education), false))
       and (not 'religion' = any (m.must_haves) or coalesce(o.religion = m.religion, false))
       and (not 'languages' = any (m.must_haves) or coalesce(o.languages && m.languages, false))
       and (not 'goal' = any (m.must_haves) or coalesce(o.goal = m.goal, false))
    from profile_details m
    cross join (select array['school', 'intermediate', 'bachelors', 'masters', 'doctorate'] as levels) l
    left join profile_details o on o.user_id = p_other
    where m.user_id = p_me
  ), true)
$$;
revoke all on function meets_must_haves(uuid, uuid) from public, anon, authenticated;

-- Same as 0001, plus must-haves in both directions. The score is still the placeholder.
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
    and (c.badge_photo_verified or c.is_demo or c.is_judge)
    and not (me.is_demo and c.is_demo)
    and (not me.is_judge or c.is_demo)
    and (not c.is_judge or me.is_demo)
    and not exists (
      select 1 from matches m
      where m.user_a = least(me.id, c.id) and m.user_b = greatest(me.id, c.id)
    )
    and meets_must_haves(me.id, c.id)
    and meets_must_haves(c.id, me.id)
  order by pc.embedding <=> me.embedding
  limit p_limit
$$;
revoke all on function find_candidates(uuid, int) from public, anon, authenticated;

-- 3. Soft points. Text instead of an enum, so a new kind of question needs no type change.
alter table question_bank alter column kind type text using kind::text;
alter table question_bank add constraint question_kind
  check (kind in ('pick_many', 'pick_one', 'free_text', 'briefcase', 'tabs', 'battery'));
drop type question_kind_t;

update question_bank set active = false where id = 'first_date_topic';

-- Scenes appear once enough items are packed: 5 items show 2, 9 or more show all 5.
update question_bank set
  kind = 'briefcase',
  prompt = 'You''re handed an empty briefcase for a mystery trip. What goes in?',
  min_picks = 5, max_picks = 10, sort_order = 1, version = 2,
  options = jsonb_build_object('items', options, 'scenes', '[
    {"id":"delay","min_items":5,"text":"Your train is stuck for three hours, and the stranger beside you looks bored. What comes out of the briefcase?"},
    {"id":"rain","min_items":5,"text":"It pours the moment you arrive, and everyone crowds under one small roof. What do you reach for?"},
    {"id":"gift","min_items":6,"text":"A local family feeds you and won''t take any money. What do you leave with them?"},
    {"id":"alone","min_items":7,"text":"You have a whole evening with no plans and no signal. What keeps you company?"},
    {"id":"lost","min_items":9,"text":"Your bag is too heavy, and only one thing can stay. What do you keep?"}
  ]'::jsonb)
where id = 'briefcase';

insert into question_bank (id, kind, prompt, options, min_picks, max_picks, sort_order, is_placeholder) values
('topics', 'tabs', 'What could you talk about all night?',
 '[{"id":"movies","label":"Movies","hint":"A movie you could talk about for hours, and why"},
   {"id":"political","label":"Political topic","hint":"A political or social issue you care about"},
   {"id":"hot_topic","label":"Hot topic","hint":"An opinion you''d defend till death, however small"}]'::jsonb,
 1, 3, 2, true),
('second_date', 'pick_one', 'Pick your perfect second date',
 '[{"id":"movie","label":"Movie night","art":"movie"},{"id":"beach","label":"A day at the beach","art":"beach"},
   {"id":"sunset","label":"Watching the sunset","art":"sunset"},{"id":"stars","label":"Stargazing","art":"stars"},
   {"id":"street_food","label":"Street food crawl","art":"street_food"},{"id":"cooking","label":"Cooking together","art":"cooking"},
   {"id":"drive","label":"A long drive","art":"drive"},{"id":"boat","label":"A boat ride","art":"boat"}]'::jsonb,
 1, 1, 3, true),
('social_battery', 'battery', 'How does your social battery work?', null, null, null, 4, true);

notify pgrst, 'reload schema';
