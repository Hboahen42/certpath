-- Structured semesters (PRP semester-terms): a season + year per semester and one semester per term per
-- student. `name` stays for display and always equals "<Season> <year>" once a term is set.
-- Semesters whose names have no season + year (e.g. "My plan") stay as they are, with season/year null.
-- No RLS or grant changes: the existing row policies on public.semesters cover the new columns.

alter table public.semesters
  add column season text constraint semesters_season_valid check (season in ('Spring', 'Summer', 'Fall')),
  add column year smallint constraint semesters_year_range check (year between 2000 and 2100),
  add constraint semesters_term_pair check ((season is null) = (year is null));

-- Convert existing rows: "Fall 2026", "fall 2026 (draft)", "Autumn 2026" -> Fall / 2026, renamed "Fall 2026".
-- When a student has several rows for the same term, only one is converted (the one already named exactly
-- "<Season> <year>", else the oldest); the others stay legacy so nothing is lost.
with parsed as (
  select id, user_id, name, created_at,
         regexp_match(name, '\m(spring|summer|fall|autumn)\s+([0-9]{4})\M', 'i') as m
  from public.semesters
), candidates as (
  select id, user_id, name, created_at,
         case lower(m[1]) when 'spring' then 'Spring' when 'summer' then 'Summer' else 'Fall' end as season,
         m[2]::int as year
  from parsed
  where m is not null and m[2]::int between 2000 and 2100
), ranked as (
  select *, row_number() over (
    partition by user_id, season, year
    order by (lower(btrim(name)) = lower(season || ' ' || year::text)) desc, created_at, id
  ) as rn
  from candidates
)
update public.semesters s
set season = r.season, year = r.year, name = r.season || ' ' || r.year::text
from ranked r
where s.id = r.id and r.rn = 1;
-- Renaming can't hit semesters_user_name_key: a row already named exactly "<Season> <year>" is always the
-- one picked (rn = 1), so no other row of that student holds that name.

alter table public.semesters
  add constraint semesters_name_matches_term check (season is null or name = season || ' ' || year::text);

-- One semester per term per student. NULLs are distinct, so legacy rows never collide.
create unique index semesters_user_term_key on public.semesters (user_id, season, year);
