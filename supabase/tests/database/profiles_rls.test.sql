-- RLS tests for public.profiles (PRP Task 8.5D.2). Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(17);

-- Two students. Inserted as postgres, before switching roles.
insert into auth.users (id, email, aud, role)
values
  ('11111111-1111-1111-1111-111111111111', 'student-a@example.test', 'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'student-b@example.test', 'authenticated', 'authenticated');

select has_table('public', 'profiles', 'profiles table exists');
select ok(
  (select relrowsecurity from pg_class where oid = 'public.profiles'::regclass),
  'RLS is enabled on profiles'
);

-- ---- Student A ----
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

select lives_ok(
  $$insert into public.profiles (id, first_name, school, career_goal)
    values ('11111111-1111-1111-1111-111111111111', 'Ada', 'Southeast Missouri State University', 'cloud')$$,
  'A can create their own profile'
);
select results_eq(
  $$select first_name from public.profiles$$,
  $$values ('Ada'::text)$$,
  'A sees exactly their own profile'
);
select lives_ok(
  $$update public.profiles set major = 'Computer Science', onboarded_at = now()
    where id = '11111111-1111-1111-1111-111111111111'$$,
  'A can update their own profile'
);
select throws_ok(
  $$update public.profiles set id = '22222222-2222-2222-2222-222222222222'
    where id = '11111111-1111-1111-1111-111111111111'$$,
  '42501',
  null,
  'A cannot move their profile to another user id'
);
select throws_ok(
  $$delete from public.profiles where id = '11111111-1111-1111-1111-111111111111'$$,
  '42501',
  null,
  'Profiles cannot be deleted from the API (only with the auth user)'
);

-- ---- Student B ----
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);

select is_empty(
  $$select * from public.profiles where id = '11111111-1111-1111-1111-111111111111'$$,
  'B cannot read A''s profile'
);
select results_eq(
  $$with changed as (
      update public.profiles set first_name = 'Mallory'
      where id = '11111111-1111-1111-1111-111111111111' returning 1)
    select count(*)::int from changed$$,
  $$values (0)$$,
  'B cannot update A''s profile (0 rows)'
);
select throws_ok(
  $$insert into public.profiles (id, first_name) values ('11111111-1111-1111-1111-111111111111', 'Mallory')$$,
  '42501',
  null,
  'B cannot insert a profile with A''s id'
);
select throws_ok(
  $$insert into public.profiles (id, first_name) values ('22222222-2222-2222-2222-222222222222', '   ')$$,
  '23514',
  null,
  'A blank first name is rejected'
);
select throws_ok(
  $$insert into public.profiles (id, first_name, career_goal) values ('22222222-2222-2222-2222-222222222222', 'Bea', 'astronaut')$$,
  '23514',
  null,
  'An unknown career goal is rejected'
);
select throws_ok(
  $$insert into public.profiles (id, first_name, major) values ('22222222-2222-2222-2222-222222222222', 'Bea', repeat('x', 81))$$,
  '23514',
  null,
  'A major longer than 80 characters is rejected'
);
select lives_ok(
  $$insert into public.profiles (id, first_name) values ('22222222-2222-2222-2222-222222222222', 'Bea')$$,
  'B can create their own profile with only a first name'
);

-- ---- Anonymous visitor ----
reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);

select throws_ok(
  $$select * from public.profiles$$,
  '42501',
  null,
  'anon cannot read profiles at all'
);

-- ---- Back to postgres: check what actually happened ----
reset role;

select is(
  (select first_name from public.profiles where id = '11111111-1111-1111-1111-111111111111'),
  'Ada',
  'A''s name is unchanged after B''s attempts'
);
select ok(
  (select updated_at >= created_at and onboarded_at is not null
     from public.profiles where id = '11111111-1111-1111-1111-111111111111'),
  'updated_at is maintained and onboarded_at was saved'
);

select * from finish();
rollback;
