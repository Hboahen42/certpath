-- The shared-research opt-in on profiles: off until chosen, each student sets only their own.
-- Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(5);

insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-0000-0000-0000000000e1', 'share-opt-a@example.test', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-0000-0000-0000000000e2', 'share-opt-b@example.test', 'authenticated', 'authenticated');
insert into public.profiles (id, first_name) values
  ('aaaaaaaa-0000-0000-0000-0000000000e1', 'A'), ('bbbbbbbb-0000-0000-0000-0000000000e2', 'B')
  on conflict (id) do nothing;

select is((select share_course_research from public.profiles where id = 'aaaaaaaa-0000-0000-0000-0000000000e1'),
  null, 'Not chosen yet by default (treated as off)');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-0000000000e1","role":"authenticated"}', true);
select lives_ok($$update public.profiles set share_course_research = true where id = 'aaaaaaaa-0000-0000-0000-0000000000e1'$$,
  'A opts in');
select is((select share_course_research from public.profiles), true, 'A sees their own choice');
select results_eq($$with u as (update public.profiles set share_course_research = true
  where id = 'bbbbbbbb-0000-0000-0000-0000000000e2' returning 1) select count(*)::int from u$$,
  $$values (0)$$, 'A cannot opt B in');

reset role;
select is((select share_course_research from public.profiles where id = 'bbbbbbbb-0000-0000-0000-0000000000e2'),
  null, 'B''s choice is unchanged');

select * from finish();
rollback;
