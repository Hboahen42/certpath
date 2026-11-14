-- Student-owned plans (PRP Phase 9B): semesters, the courses planned in them, and meeting times for
-- manually entered courses. Catalog-sourced courses point at public.course_sections (section_id) and read
-- their meetings from public.section_meetings; nothing from the catalog is copied here.
-- Every row carries user_id (defaults to the caller) and RLS limits each student to their own rows.
-- Deliberately NOT here (open product decisions): a seven-course limit, conflicts blocking saves.

create table public.semesters (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null constraint semesters_name_length check (length(btrim(name)) between 1 and 40),
  term_code text constraint semesters_term_code_format check (term_code is null or term_code ~ '^[0-9]{6}$'),
  created_at timestamptz not null default now()
);
-- "Fall 2026" and "fall 2026" are the same semester (the app checks this too).
create unique index semesters_user_name_key on public.semesters (user_id, lower(btrim(name)));

create table public.planned_courses (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  semester_id bigint not null references public.semesters (id) on delete cascade,
  section_id bigint references public.course_sections (id), -- set when added from the catalog
  course_code text not null constraint planned_courses_code_format check (course_code ~ '^[A-Z]{2}[0-9]{3}$'),
  title text not null constraint planned_courses_title_length check (length(btrim(title)) between 1 and 120),
  credits numeric(4, 1) constraint planned_courses_credits_range check (credits >= 0),
  status text not null default 'planned' constraint planned_courses_status_valid check (status in ('planned', 'completed')),
  created_at timestamptz not null default now(),
  constraint planned_courses_semester_code_key unique (semester_id, course_code)
);

create table public.planned_meetings (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  planned_course_id bigint not null references public.planned_courses (id) on delete cascade,
  day_numbers smallint[] not null default '{}',
  start_time time,
  end_time time,
  location text constraint planned_meetings_location_length check (location is null or length(location) <= 120),
  start_date date,
  end_date date,
  meeting_type text constraint planned_meetings_type_length check (meeting_type is null or length(meeting_type) <= 60),
  constraint planned_meetings_time_pair check ((start_time is null) = (end_time is null)),
  constraint planned_meetings_time_order check (start_time is null or start_time < end_time),
  constraint planned_meetings_date_order check (start_date is null or end_date is null or start_date <= end_date),
  constraint planned_meetings_days_valid check (day_numbers <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]),
  -- Scheduled (days + times) or no set time (neither), like the catalog.
  constraint planned_meetings_days_times_pair check ((start_time is null) = (cardinality(day_numbers) = 0))
);

-- Indexes for the app's queries: a student's semesters, a semester's courses, a course's meetings.
create index semesters_user_id_idx on public.semesters (user_id);
create index planned_courses_semester_id_idx on public.planned_courses (semester_id);
create index planned_courses_user_id_idx on public.planned_courses (user_id);
create index planned_meetings_planned_course_id_idx on public.planned_meetings (planned_course_id);

alter table public.semesters enable row level security;
alter table public.planned_courses enable row level security;
alter table public.planned_meetings enable row level security;

revoke all on table public.semesters, public.planned_courses, public.planned_meetings from anon, authenticated;
grant select, insert, update, delete on table public.semesters, public.planned_courses, public.planned_meetings to authenticated;

-- semesters
create policy "Students read their own semesters" on public.semesters
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Students create their own semesters" on public.semesters
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Students update their own semesters" on public.semesters
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Students delete their own semesters" on public.semesters
  for delete to authenticated using (user_id = (select auth.uid()));

-- planned_courses: the semester must belong to the same student, or a student could attach courses
-- to someone else's semester id.
create policy "Students read their own planned courses" on public.planned_courses
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Students add courses to their own semesters" on public.planned_courses
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.semesters s where s.id = semester_id and s.user_id = (select auth.uid()))
  );
create policy "Students update their own planned courses" on public.planned_courses
  for update to authenticated using (user_id = (select auth.uid())) with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.semesters s where s.id = semester_id and s.user_id = (select auth.uid()))
  );
create policy "Students delete their own planned courses" on public.planned_courses
  for delete to authenticated using (user_id = (select auth.uid()));

-- planned_meetings: the course must belong to the same student.
create policy "Students read their own meetings" on public.planned_meetings
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Students add meetings to their own courses" on public.planned_meetings
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.planned_courses c where c.id = planned_course_id and c.user_id = (select auth.uid()))
  );
create policy "Students update their own meetings" on public.planned_meetings
  for update to authenticated using (user_id = (select auth.uid())) with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.planned_courses c where c.id = planned_course_id and c.user_id = (select auth.uid()))
  );
create policy "Students delete their own meetings" on public.planned_meetings
  for delete to authenticated using (user_id = (select auth.uid()));
