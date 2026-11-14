-- RLS + constraint tests for semesters / planned_courses / planned_meetings and catalog access
-- (PRP Task 9B.2). Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(34);

-- Users and a catalog section, created as postgres.
insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'plan-a@example.test', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'plan-b@example.test', 'authenticated', 'authenticated');

insert into public.courses (course_code, title, department) values ('ZZ101', 'Test Catalog Course', 'ZZ');
insert into public.course_sections (course_id, term_code, crn, section, credit_hours)
  select id, '209920', '99999', '01', 3 from public.courses where course_code = 'ZZ101';
insert into public.section_meetings (section_id, meeting_order, time_range, days, start_time, end_time, day_numbers, start_date, end_date)
  select id, 1, '9:30 am - 10:45 am', 'TR', '09:30', '10:45', '{2,4}', '2099-01-19', '2099-05-14'
  from public.course_sections where crn = '99999';

select ok((select bool_and(relrowsecurity) from pg_class where oid in
  ('public.semesters'::regclass, 'public.planned_courses'::regclass, 'public.planned_meetings'::regclass)),
  'RLS is enabled on all three plan tables');

-- ================= Student A =================
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);

select lives_ok($$insert into public.semesters (name, term_code) values ('Spring 2099', '209920')$$,
  'A creates a semester (user_id defaults to A)');
select is((select user_id::text from public.semesters where name = 'Spring 2099'),
  'aaaaaaaa-0000-0000-0000-000000000001', 'user_id was filled from the session');
select throws_ok($$insert into public.semesters (name) values ('spring 2099')$$, '23505', null,
  'Semester names are unique per student, ignoring case');
select throws_ok($$insert into public.semesters (name) values ('   ')$$, '23514', null, 'Blank semester name rejected');
select throws_ok($$insert into public.semesters (name, term_code) values ('Bad term', '2099')$$, '23514', null,
  'Malformed term code rejected');

select lives_ok($$insert into public.planned_courses (semester_id, course_code, title, credits)
  select id, 'CS445', 'Data Structures', 3 from public.semesters where name = 'Spring 2099'$$,
  'A adds a manual course to their semester');
select lives_ok($$insert into public.planned_meetings (planned_course_id, day_numbers, start_time, end_time, location)
  select id, '{1,3,5}', '09:00', '10:00', 'Dunn 101' from public.planned_courses where course_code = 'CS445'$$,
  'A adds a meeting to their course');
select lives_ok($$insert into public.planned_meetings (planned_course_id) select id from public.planned_courses where course_code = 'CS445'$$,
  'A adds a no-set-time (online) meeting');
select lives_ok($$insert into public.planned_courses (semester_id, section_id, course_code, title, credits)
  select s.id, cs.id, 'ZZ101', 'Test Catalog Course', 3
  from public.semesters s, public.course_sections cs where s.name = 'Spring 2099' and cs.crn = '99999'$$,
  'A adds a catalog section (section_id, no copied meetings)');
select throws_ok($$insert into public.planned_courses (semester_id, course_code, title, credits)
  select id, 'CS445', 'Again', 3 from public.semesters where name = 'Spring 2099'$$, '23505', null,
  'The same course twice in one semester is rejected');
select throws_ok($$insert into public.planned_courses (semester_id, course_code, title)
  select id, 'CS4450', 'Bad code' from public.semesters where name = 'Spring 2099'$$, '23514', null,
  'Course code must be AA999');
select throws_ok($$insert into public.planned_meetings (planned_course_id, day_numbers)
  select id, '{1}' from public.planned_courses where course_code = 'CS445'$$, '23514', null,
  'Days without times rejected');
select throws_ok($$insert into public.planned_meetings (planned_course_id, day_numbers, start_time, end_time)
  select id, '{1}', '10:00', '09:00' from public.planned_courses where course_code = 'CS445'$$, '23514', null,
  'End time before start rejected');
select throws_ok($$insert into public.planned_meetings (planned_course_id, day_numbers, start_time, end_time)
  select id, '{7}', '09:00', '10:00' from public.planned_courses where course_code = 'CS445'$$, '23514', null,
  'Weekday 7 rejected');

select is((select count(*)::int from public.semesters s join public.course_sections cs on cs.term_code = s.term_code
  where cs.crn = '99999'), 1, 'A can read the catalog (and join it to their plan)');
select is((select count(*)::int from public.section_meetings m join public.course_sections cs on cs.id = m.section_id
  where cs.crn = '99999' and m.day_numbers = '{2,4}' and m.start_time = '09:30'), 1,
  'A can read normalized catalog meetings');

-- ================= Student B =================
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-0000-0000-000000000002","role":"authenticated"}', true);

select is_empty($$select * from public.semesters$$, 'B sees none of A''s semesters');
select is_empty($$select * from public.planned_courses$$, 'B sees none of A''s planned courses');
select is_empty($$select * from public.planned_meetings$$, 'B sees none of A''s meetings');
select results_eq($$with u as (update public.semesters set name = 'Hacked' returning 1) select count(*)::int from u$$,
  $$values (0)$$, 'B cannot rename A''s semester');
select results_eq($$with d as (delete from public.planned_courses returning 1) select count(*)::int from d$$,
  $$values (0)$$, 'B cannot delete A''s courses');
select results_eq($$with d as (delete from public.semesters
  where user_id = 'aaaaaaaa-0000-0000-0000-000000000001' returning 1) select count(*)::int from d$$,
  $$values (0)$$, 'B cannot delete A''s semesters');
select results_eq($$with u as (update public.planned_courses set title = 'Hacked' returning 1) select count(*)::int from u$$,
  $$values (0)$$, 'B cannot edit A''s courses');
select results_eq($$with u as (update public.planned_meetings set location = 'Hacked' returning 1) select count(*)::int from u$$,
  $$values (0)$$, 'B cannot edit A''s meetings');
select results_eq($$with d as (delete from public.planned_meetings returning 1) select count(*)::int from d$$,
  $$values (0)$$, 'B cannot delete A''s meetings');

reset role;
create temporary table a_ids as
  select (select id from public.semesters where name = 'Spring 2099') as semester_id,
         (select id from public.planned_courses where course_code = 'CS445') as course_id;
grant select on a_ids to authenticated;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-0000-0000-000000000002","role":"authenticated"}', true);

select throws_ok($$insert into public.planned_courses (semester_id, course_code, title) select semester_id, 'HI101', 'Sneaky' from a_ids$$,
  '42501', null, 'B cannot add a course to A''s semester id');
select throws_ok($$insert into public.planned_meetings (planned_course_id) select course_id from a_ids$$,
  '42501', null, 'B cannot add a meeting to A''s course id');
select throws_ok($$insert into public.planned_courses (user_id, semester_id, course_code, title)
  select 'aaaaaaaa-0000-0000-0000-000000000001', semester_id, 'HI101', 'Impersonation' from a_ids$$,
  '42501', null, 'B cannot write rows as A');
select lives_ok($$insert into public.semesters (name) values ('Spring 2099')$$,
  'B can use the same semester name as A (unique per student)');

-- ================= Anonymous =================
reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok($$select * from public.semesters$$, '42501', null, 'anon cannot read semesters');
select is_empty($$select * from public.courses$$, 'anon cannot read the catalog (no rows)');

-- ================= Cascade (as postgres) =================
reset role;
delete from public.semesters where name = 'Spring 2099' and user_id = 'aaaaaaaa-0000-0000-0000-000000000001';
select is((select count(*)::int from public.planned_courses where user_id = 'aaaaaaaa-0000-0000-0000-000000000001'), 0,
  'Deleting a semester deletes its courses');
select is((select count(*)::int from public.planned_meetings where user_id = 'aaaaaaaa-0000-0000-0000-000000000001'), 0,
  '... and their meetings');

select * from finish();
rollback;
