-- Course-code matches rank before title-only matches, before paging.
begin;
create extension if not exists pgtap with schema extensions;

select plan(5);

insert into auth.users (id, email, aud, role) values
  ('eeeeeeee-0000-0000-0000-000000000005', 'catalog-search@example.test', 'authenticated', 'authenticated');

insert into public.courses (course_code, title, department) values
  ('CH101', 'Chemistry I', 'CH'),
  ('CH202', 'Organic Chemistry', 'CH'),
  ('AV001', 'Flight Lab Scheduling', 'AV'),
  ('AV002', 'Chemistry Basics', 'AV'),
  ('CH999', 'Summer Chemistry', 'CH');

insert into public.course_sections (course_id, term_code, crn, section, credit_hours)
select id, '209930', crn, '01', 3
from public.courses
join (values
  ('CH101', '60001'),
  ('CH202', '60002'),
  ('AV001', '60003'),
  ('AV002', '60004')
) as course_crns(course_code, crn) using (course_code);

insert into public.course_sections (course_id, term_code, crn, section, credit_hours)
select id, '209920', '60005', '01', 3
from public.courses
where course_code = 'CH999';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"eeeeeeee-0000-0000-0000-000000000005","role":"authenticated"}', true);

select results_eq($$
  select c.course_code
  from public.search_catalog_course_ids('209930', 'CH', 0, 2) as result
  join public.courses c on c.id = result.course_id
  order by result.search_position
$$, $$values ('CH101'::text), ('CH202'::text)$$,
  'Course-code matches come first on the initial page');

select results_eq($$
  select c.course_code
  from public.search_catalog_course_ids('209930', 'CH', 2, 2) as result
  join public.courses c on c.id = result.course_id
  order by result.search_position
$$, $$values ('AV001'::text), ('AV002'::text)$$,
  'Title-only matches follow course-code matches on later pages');

select results_eq($$
  select c.course_code
  from public.search_catalog_course_ids('209930', '', 0, 10) as result
  join public.courses c on c.id = result.course_id
  order by result.search_position
$$, $$values ('AV001'::text), ('AV002'::text), ('CH101'::text), ('CH202'::text)$$,
  'Browsing remains limited to the requested term and sorted by code');

select is_empty($$select * from public.search_catalog_course_ids('209930', 'no-match', 0, 10)$$,
  'A query with no matches returns no course ids');

reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok($$select * from public.search_catalog_course_ids('209930', 'CH', 0, 10)$$,
  '42501', null, 'Anonymous users cannot execute catalog search');

select * from finish();
rollback;
