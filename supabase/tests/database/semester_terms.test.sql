-- Season + year rules on public.semesters (PRP semester-terms). Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(13);

insert into auth.users (id, email, aud, role) values
  ('cccccccc-0000-0000-0000-000000000003', 'terms-c@example.test', 'authenticated', 'authenticated'),
  ('dddddddd-0000-0000-0000-000000000004', 'terms-d@example.test', 'authenticated', 'authenticated');

select has_column('public', 'semesters', 'season', 'semesters has a season column');
select has_column('public', 'semesters', 'year', 'semesters has a year column');

-- ================= Student C =================
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-0000-0000-000000000003","role":"authenticated"}', true);

select lives_ok($$insert into public.semesters (name, season, year) values ('Fall 2099', 'Fall', 2099)$$,
  'C adds Fall 2099 with a season and year');
select throws_ok($$insert into public.semesters (name, season, year) values ('Fall 2099', 'Fall', 2099)$$,
  '23505', null, 'The same term twice is rejected');
select throws_ok($$insert into public.semesters (name, season, year) values ('Summer 2099', 'Fall', 2099)$$,
  '23514', null, 'The name must match the season and year');
select throws_ok($$insert into public.semesters (name, season, year) values ('Winter 2099', 'Winter', 2099)$$,
  '23514', null, 'Unknown season rejected');
select throws_ok($$insert into public.semesters (name, season, year) values ('Spring 2099', 'Spring', null)$$,
  '23514', null, 'A season without a year is rejected');
select throws_ok($$insert into public.semesters (name, season, year) values ('Spring 1999', 'Spring', 1999)$$,
  '23514', null, 'Years outside 2000-2100 rejected');
select lives_ok($$insert into public.semesters (name) values ('My plan')$$,
  'A legacy semester without a term can still exist');
select throws_ok($$update public.semesters set season = 'Spring', year = 2099 where name = 'My plan'$$,
  '23514', null, 'Setting a term without renaming is rejected');
select lives_ok($$update public.semesters set name = 'Spring 2099', season = 'Spring', year = 2099 where name = 'My plan'$$,
  'Set term converts a legacy semester (name + season + year together)');

-- ================= Student D =================
select set_config('request.jwt.claims', '{"sub":"dddddddd-0000-0000-0000-000000000004","role":"authenticated"}', true);

select lives_ok($$insert into public.semesters (name, season, year) values ('Fall 2099', 'Fall', 2099)$$,
  'Another student can have the same term');
select results_eq($$with u as (update public.semesters set name = 'Summer 2099', season = 'Summer'
  where user_id = 'cccccccc-0000-0000-0000-000000000003' returning 1) select count(*)::int from u$$,
  $$values (0)$$, 'D cannot change C''s semesters');

select * from finish();
rollback;
