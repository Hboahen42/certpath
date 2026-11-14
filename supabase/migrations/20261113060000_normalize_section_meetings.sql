-- Structured meeting columns for the catalog (PRP Phase 9A).
-- The importer (backend/scripts/import_semo_courses.py, via backend/app/services/meeting_parser.py)
-- parses Banner's display text into these. The original text columns stay for traceability.
-- Existing rows get NULL / '{}' until the catalog is re-imported.

alter table public.section_meetings
  add column start_time time,
  add column end_time time,
  add column day_numbers smallint[] not null default '{}',
  add column start_date date,
  add column end_date date,
  add constraint section_meetings_time_pair check ((start_time is null) = (end_time is null)),
  add constraint section_meetings_time_order check (start_time is null or start_time < end_time),
  add constraint section_meetings_date_order check (start_date is null or end_date is null or start_date <= end_date),
  add constraint section_meetings_days_valid check (day_numbers <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]);

comment on column public.section_meetings.day_numbers is 'Weekdays, Sunday = 0 (JavaScript getDay). Empty for TBA / online meetings.';

-- Same importer as 20261112070241, plus the structured fields. Every existing validation, the
-- SECURITY DEFINER + empty search_path setup and the service_role-only grant are unchanged.
create or replace function public.import_semo_catalog(p_records jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    rec jsonb;
    meeting jsonb;
    course_id_value bigint;
    section_id_value bigint;
    total integer := 0;
    meetings_total integer := 0;
    seen_keys text[] := array[]::text[];
    record_key text;
begin
    if jsonb_typeof(p_records) is distinct from 'array' or jsonb_array_length(p_records) = 0 then
        raise exception 'Expected a nonempty JSON array';
    end if;

    for rec in select value from jsonb_array_elements(p_records) loop
        if coalesce(rec->>'course_code', '') !~ '^[A-Z]{2}[0-9]{3}$'
           or coalesce(rec->>'crn', '') !~ '^[0-9]{5}$'
           or coalesce(rec->>'term_code', '') !~ '^[0-9]{6}$'
           or nullif(btrim(rec->>'title'), '') is null
           or nullif(btrim(rec->>'section'), '') is null
           or coalesce(rec->>'department', '') <> left(rec->>'course_code', 2)
           or jsonb_typeof(rec->'meetings') is distinct from 'array'
           or jsonb_typeof(rec->'credit_hours') is distinct from 'number'
           or (rec->>'credit_hours')::numeric < 0
           or (rec->>'credit_hours')::numeric > 999.9 then
            raise exception 'Invalid catalog record: %', rec;
        end if;
        record_key := (rec->>'term_code') || ':' || (rec->>'crn');
        if record_key = any(seen_keys) then
            raise exception 'Duplicate term/CRN: %', record_key;
        end if;
        seen_keys := array_append(seen_keys, record_key);

        insert into public.courses (course_code, title, department)
        values (rec->>'course_code', rec->>'title', rec->>'department')
        on conflict (course_code, title)
        do update set department = excluded.department
        returning id into course_id_value;

        insert into public.course_sections (course_id, term_code, crn, section, credit_hours, updated_at)
        values (course_id_value, rec->>'term_code', rec->>'crn', rec->>'section', (rec->>'credit_hours')::numeric, now())
        on conflict (term_code, crn)
        do update set course_id = excluded.course_id,
                      section = excluded.section,
                      credit_hours = excluded.credit_hours,
                      updated_at = now()
        returning id into section_id_value;

        delete from public.section_meetings where section_id = section_id_value;
        for meeting in select value from jsonb_array_elements(rec->'meetings') loop
            if meeting ? 'day_numbers' and jsonb_typeof(meeting->'day_numbers') is distinct from 'array' then
                raise exception 'Invalid day_numbers in meeting: %', meeting;
            end if;
            insert into public.section_meetings
                (section_id, meeting_order, time_range, days, location, date_range, meeting_type, instructor,
                 start_time, end_time, day_numbers, start_date, end_date)
            values
                (section_id_value, (meeting->>'meeting_order')::integer,
                 meeting->>'time_range', meeting->>'days', meeting->>'location',
                 meeting->>'date_range', meeting->>'meeting_type', meeting->>'instructor',
                 nullif(meeting->>'start_time', '')::time,
                 nullif(meeting->>'end_time', '')::time,
                 array(select d::smallint from jsonb_array_elements_text(coalesce(meeting->'day_numbers', '[]'::jsonb)) as d order by 1),
                 nullif(meeting->>'start_date', '')::date,
                 nullif(meeting->>'end_date', '')::date);
            meetings_total := meetings_total + 1;
        end loop;
        total := total + 1;
    end loop;
    return jsonb_build_object('sections', total, 'meetings', meetings_total);
end;
$$;

revoke all on function public.import_semo_catalog(jsonb) from public, anon, authenticated;
grant execute on function public.import_semo_catalog(jsonb) to service_role;

-- Terms present in the catalog, for "Link to SEMO term" when creating a semester. The label (e.g.
-- "Spring 2027") is derived in the app from typical_start, the most common meeting start date, because
-- a term can include intersession sections that start weeks earlier.
create function public.catalog_terms()
returns table (term_code text, typical_start date, first_start date, last_end date, sections bigint)
language sql
stable
set search_path = ''
as $$
    select s.term_code,
           mode() within group (order by m.start_date) as typical_start,
           min(m.start_date) as first_start,
           max(m.end_date) as last_end,
           count(distinct s.id) as sections
    from public.course_sections s
    left join public.section_meetings m on m.section_id = s.id
    group by s.term_code
    order by s.term_code desc;
$$;

revoke all on function public.catalog_terms() from public, anon;
grant execute on function public.catalog_terms() to authenticated;
