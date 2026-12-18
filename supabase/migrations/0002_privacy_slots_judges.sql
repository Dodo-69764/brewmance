-- Brewmance 0002: follow-ups to 0001_init.sql

-- 1. Privacy. RLS lets match partners read each other's rows, which included the
--    exact date of birth and face embeddings. Column grants hide those from every
--    browser client; the server (service role) still reads them and returns age.
revoke select on profiles from anon, authenticated;
grant select (id, display_name, gender, seeking, pref_age_min, pref_age_max, city_id,
              city_verified, bio, badge_photo_verified, badge_age_verified, status,
              cooldown_until, is_demo, is_judge, signup_paid, created_at, updated_at)
  on profiles to authenticated;

revoke select on photos from anon, authenticated;
grant select (id, user_id, position, path_display, path_thumb, face_found, faces_count,
              signed_url, signed_url_expires_at, created_at)
  on photos to authenticated;

-- 2. Photos are locked in once verified: the browser can no longer delete rows or
--    files directly. DELETE /api/photos/:id does it, during onboarding only.
drop policy "delete own photos" on photos;
drop policy "delete own photos" on storage.objects;

-- 3. Café slots. 0001 seeds only 7 days, so later demos would have no slots.
--    Safe to call repeatedly; the server calls it before listing slots.
create unique index cafe_slots_unique_time on cafe_slots (cafe_id, starts_at);

create or replace function ensure_cafe_slots(p_days int default 7) returns void
language sql security definer set search_path = public as $$
  insert into cafe_slots (cafe_id, starts_at)
  select cf.id,
         (date_trunc('day', now() at time zone 'Asia/Karachi') + make_interval(days => d, hours => h))
           at time zone 'Asia/Karachi'
  from cafes cf
  cross join generate_series(1, least(p_days, 30)) as d
  cross join (values (11), (15), (18)) as t(h)
  where cf.active
  on conflict (cafe_id, starts_at) do nothing
$$;
revoke all on function ensure_cafe_slots(int) from public, anon, authenticated;
grant execute on function ensure_cafe_slots(int) to service_role;

-- 4. Judge passes: use up one redemption atomically.
create or replace function redeem_judge_pass(p_code text) returns boolean
language sql security definer set search_path = public as $$
  with used as (
    update judge_passes set uses_left = uses_left - 1
    where code = upper(trim(p_code)) and uses_left > 0
      and (expires_at is null or expires_at > now())
    returning 1
  )
  select exists (select 1 from used)
$$;
revoke all on function redeem_judge_pass(text) from public, anon, authenticated;
grant execute on function redeem_judge_pass(text) to service_role;

notify pgrst, 'reload schema';
