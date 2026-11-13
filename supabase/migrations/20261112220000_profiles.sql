-- Student profiles: onboarding answers (PRP Phase 8.5D).
-- One row per auth user, created by the student's own browser during onboarding (no trigger, no
-- SECURITY DEFINER). Only first_name is required; the CHECKs mirror
-- frontend/src/features/onboarding/onboardingForm.js.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  first_name text not null
    constraint profiles_first_name_length check (length(btrim(first_name)) between 1 and 40),
  school text
    constraint profiles_school_length check (school is null or length(btrim(school)) between 1 and 120),
  major text
    constraint profiles_major_length check (major is null or length(btrim(major)) between 1 and 80),
  career_goal text
    constraint profiles_career_goal_valid
    check (career_goal is null or career_goal in ('software', 'cloud', 'security', 'data_ai', 'networking', 'unsure')),
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is 'Onboarding answers for each student. Owner-only access via RLS.';
comment on column public.profiles.onboarded_at is 'Set when onboarding is finished; null sends the student back to /onboarding.';

-- Keep updated_at honest without trusting the client's clock.
create function public.profiles_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  new.created_at := old.created_at;
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.profiles_set_updated_at();

alter table public.profiles enable row level security;

-- Least privilege: anon gets nothing; students can read, create and change only their own row.
-- No DELETE: the row goes away with the auth user (on delete cascade).
revoke all on table public.profiles from anon, authenticated;
grant select, insert, update on table public.profiles to authenticated;

create policy "Students can read their own profile"
on public.profiles for select
to authenticated
using (id = (select auth.uid()));

create policy "Students can create their own profile"
on public.profiles for insert
to authenticated
with check (id = (select auth.uid()));

create policy "Students can update their own profile"
on public.profiles for update
to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));
