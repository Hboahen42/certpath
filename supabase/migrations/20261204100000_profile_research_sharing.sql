-- Opt-in for shared course research (2026-12-03, user decision).
--
-- null  = the student hasn't chosen yet (treated as OFF; the Certifications page asks once)
-- true  = use results other students already looked up, and add theirs to the pool (catalog courses only)
-- false = private: every course is looked up with the student's own key, shown only to them, never added to the pool
--
-- Lives on the student's own profile row, so the existing profile policies apply (read/update own row only).
alter table public.profiles add column share_course_research boolean;

comment on column public.profiles.share_course_research is
    'Opt-in to shared course research: null = not chosen yet (off), true = use and add to the pool, false = private.';
