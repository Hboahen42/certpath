-- RLS + constraint tests for public.course_research and public.taken_courses (PRP ai-certs-3).
-- Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(18);

insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-0000-0000-0000000000c1', 'research-a@example.test', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-0000-0000-0000000000c2', 'research-b@example.test', 'authenticated', 'authenticated');

select ok((select bool_and(relrowsecurity) from pg_class
  where oid in ('public.course_research'::regclass, 'public.taken_courses'::regclass)), 'RLS is enabled on both tables');

-- ================= Student A =================
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-0000000000c1","role":"authenticated"}', true);

select lives_ok($$insert into public.course_research (course_code, course_title, provider, model)
  values ('CY201', 'Intro to Cybersecurity & AI', 'openai', 'gpt-6.2-astra')$$, 'A queues research for a course');
select is((select status || '/' || results::text from public.course_research), 'pending/[]', 'Defaults: pending, no results');
select lives_ok($$update public.course_research set status = 'done',
  results = '[{"slug":"comptia-security-plus"}]'::jsonb where course_code = 'CY201'$$, 'A saves results');
select throws_ok($$insert into public.course_research (course_code, course_title, provider, model)
  values ('CY201', 'Again', 'openai', 'gpt-6.2-astra')$$, '23505', null, 'One research row per course per student');
select throws_ok($$insert into public.course_research (course_code, course_title, provider, model)
  values ('CY 201', 'Bad code', 'openai', 'm')$$, '23514', null, 'Course code must be stored without spaces');
select throws_ok($$update public.course_research set status = 'running'$$, '23514', null, 'Unknown status rejected');
select throws_ok($$update public.course_research set error_kind = 'provider said something'$$, '23514', null,
  'error_kind must be a fixed kind');
select throws_ok($$update public.course_research set results = '{"not":"an array"}'::jsonb$$, '23514', null,
  'results must be a JSON array');
select lives_ok($$insert into public.taken_courses (course_code, title) values ('CS155', 'Computer Science I')$$,
  'A marks a course as taken');
select throws_ok($$insert into public.taken_courses (course_code, title) values ('CS155', 'Again')$$, '23505', null,
  'A course is taken once');
select throws_ok($$insert into public.taken_courses (course_code, title) values ('cs155x', 'Bad')$$, '23514', null,
  'Taken course code format checked');

-- ================= Student B =================
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-0000-0000-0000000000c2","role":"authenticated"}', true);
select is_empty($$select * from public.course_research$$, 'B sees none of A''s research');
select is_empty($$select * from public.taken_courses$$, 'B sees none of A''s taken courses');
select results_eq($$with u as (update public.course_research set status = 'failed' returning 1) select count(*)::int from u$$,
  $$values (0)$$, 'B cannot change A''s research');
select results_eq($$with d as (delete from public.taken_courses returning 1) select count(*)::int from d$$,
  $$values (0)$$, 'B cannot delete A''s taken courses');

-- ================= Anonymous =================
reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok($$select * from public.course_research$$, '42501', null, 'anon cannot read research');

-- ================= Cascade (as postgres) =================
reset role;
delete from auth.users where id = 'aaaaaaaa-0000-0000-0000-0000000000c1';
select is((select count(*)::int from public.course_research) + (select count(*)::int from public.taken_courses), 0,
  'Deleting the account deletes research and taken courses');

select * from finish();
rollback;
