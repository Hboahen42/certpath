-- Course research shared by all students (cost saving, 2026-12-03).
--
-- Which certifications a catalog course prepares for is the same for every student, so each course is looked up once
-- and reused: a student whose course is already here gets its results copied into their own course_research for free.
--
-- Integrity: students may READ this table but never write it. Only the CertPath backend writes it, with the project's
-- secret key (service_role), and only for courses in the official catalog (public.courses), researched with the
-- catalog's own title. So no student can plant results that other students would see.
-- Contains no personal data: course codes/titles and AI-researched certification matches only.

create table public.shared_course_research (
    course_code text primary key check (course_code ~ '^[A-Z]{2,4}[0-9]{3}$'),
    course_title text not null check (char_length(course_title) between 1 and 200),
    results jsonb not null default '[]'::jsonb check (jsonb_typeof(results) = 'array'),
    provider text not null check (provider in ('anthropic', 'openai')),
    model text not null check (char_length(model) between 1 and 100),
    researched_at timestamptz not null default now()
);

comment on table public.shared_course_research is
    'AI course research reused by all students. Written only by the backend (service_role); read-only for students.';

alter table public.shared_course_research enable row level security;

-- Supabase grants new public tables to anon/authenticated by default: take that back, then allow reading only.
revoke all on table public.shared_course_research from anon, authenticated;
grant select on table public.shared_course_research to authenticated;
grant select, insert, update, delete on table public.shared_course_research to service_role;

create policy "Signed-in students read shared course research" on public.shared_course_research
    for select to authenticated using (true);
-- No insert/update/delete policies: students can't write (service_role bypasses RLS).
