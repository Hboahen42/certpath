-- Course research for AI certification recommendations (PRP ai-certs-3). Every row belongs to one student; the
-- backend reads and writes these tables WITH THE STUDENT'S OWN TOKEN (RLS applies), using the student's own AI key.
-- Nothing here is shared between students.

-- One research run per student per course: which certifications the course prepares for, as validated by the
-- backend (see backend/app/services/ai/validation.py). Each course is researched once per student.
create table public.course_research (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_code text not null constraint course_research_code_format check (course_code ~ '^[A-Z]{2,4}[0-9]{3}$'),
  course_title text not null constraint course_research_title_length check (length(btrim(course_title)) between 1 and 120),
  provider text not null constraint course_research_provider_valid check (provider in ('anthropic', 'openai')),
  model text not null constraint course_research_model_length check (length(model) between 1 and 80),
  status text not null default 'pending' constraint course_research_status_valid check (status in ('pending', 'done', 'failed')),
  -- Why it failed, as a fixed kind (never provider text).
  error_kind text constraint course_research_error_kind_valid check (
    error_kind is null or error_kind in ('invalid_key', 'no_access', 'billing', 'rate_limited', 'unavailable', 'refused', 'bad_output')
  ),
  results jsonb not null default '[]'::jsonb constraint course_research_results_array check (jsonb_typeof(results) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint course_research_user_code_key unique (user_id, course_code)
);

-- Earlier coursework: courses the student marked "I've taken this" (they count for recommendations like planned ones).
create table public.taken_courses (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_code text not null constraint taken_courses_code_format check (course_code ~ '^[A-Z]{2,4}[0-9]{3}$'),
  title text not null constraint taken_courses_title_length check (length(btrim(title)) between 1 and 120),
  created_at timestamptz not null default now(),
  primary key (user_id, course_code)
);

alter table public.course_research enable row level security;
alter table public.taken_courses enable row level security;

revoke all on table public.course_research, public.taken_courses from anon, authenticated;
grant select, insert, update, delete on table public.course_research, public.taken_courses to authenticated;

create policy "Students read their own course research" on public.course_research
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Students add their own course research" on public.course_research
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Students update their own course research" on public.course_research
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Students delete their own course research" on public.course_research
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "Students read their own taken courses" on public.taken_courses
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Students add their own taken courses" on public.taken_courses
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Students update their own taken courses" on public.taken_courses
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Students remove their own taken courses" on public.taken_courses
  for delete to authenticated using (user_id = (select auth.uid()));
