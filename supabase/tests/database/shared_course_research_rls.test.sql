-- RLS + constraint tests for public.shared_course_research (shared course research, 2026-12-03).
-- Students read it; only service_role (the backend's secret key) writes it.
-- Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(11);

insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-0000-0000-0000000000d1', 'shared-a@example.test', 'authenticated', 'authenticated');

select ok((select relrowsecurity from pg_class where oid = 'public.shared_course_research'::regclass), 'RLS is enabled');

-- ================= Backend (service_role) =================
set local role service_role;
select lives_ok($$insert into public.shared_course_research (course_code, course_title, results, provider, model)
  values ('CY201', 'Intro to Cybersecurity & AI', '[{"slug":"comptia-security-plus"}]', 'anthropic', 'claude-sonnet-5-5')$$,
  'The backend saves shared research');
select lives_ok($$update public.shared_course_research set results = '[]' where course_code = 'CY201'$$,
  'The backend refreshes it');
select throws_ok($$insert into public.shared_course_research (course_code, course_title, provider, model)
  values ('CY 201', 'Bad code', 'openai', 'm')$$, '23514', null, 'Course code stored without spaces');
select throws_ok($$insert into public.shared_course_research (course_code, course_title, results, provider, model)
  values ('CY202', 'T', '{"not":"array"}', 'openai', 'm')$$, '23514', null, 'results must be a JSON array');
select throws_ok($$insert into public.shared_course_research (course_code, course_title, provider, model)
  values ('CY203', 'T', 'someone-else', 'm')$$, '23514', null, 'provider must be anthropic or openai');

-- ================= A signed-in student =================
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-0000000000d1","role":"authenticated"}', true);
select is((select count(*)::int from public.shared_course_research), 1, 'A student can read shared research');
select throws_ok($$insert into public.shared_course_research (course_code, course_title, provider, model)
  values ('CS480', 'Fake results', 'openai', 'm')$$, '42501', null, 'A student cannot add shared research');
select throws_ok($$update public.shared_course_research set results = '[{"slug":"planted"}]'$$, '42501', null,
  'A student cannot change shared research');
select throws_ok($$delete from public.shared_course_research$$, '42501', null, 'A student cannot delete shared research');

-- ================= Anonymous =================
reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok($$select * from public.shared_course_research$$, '42501', null, 'anon cannot read shared research');

select * from finish();
rollback;
