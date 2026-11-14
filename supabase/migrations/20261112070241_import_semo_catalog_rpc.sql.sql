-- Transactional catalog importer. Call only from a trusted backend using service_role.
CREATE OR REPLACE FUNCTION public.import_semo_catalog(p_records jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    rec jsonb;
    meeting jsonb;
    course_id_value bigint;
    section_id_value bigint;
    total integer := 0;
    meetings_total integer := 0;
    seen_keys text[] := ARRAY[]::text[];
    record_key text;
BEGIN
    IF jsonb_typeof(p_records) IS DISTINCT FROM 'array' OR jsonb_array_length(p_records) = 0 THEN
        RAISE EXCEPTION 'Expected a nonempty JSON array';
    END IF;

    FOR rec IN SELECT value FROM jsonb_array_elements(p_records) LOOP
        IF coalesce(rec->>'course_code', '') !~ '^[A-Z]{2}[0-9]{3}$'
           OR coalesce(rec->>'crn', '') !~ '^[0-9]{5}$'
           OR coalesce(rec->>'term_code', '') !~ '^[0-9]{6}$'
           OR nullif(btrim(rec->>'title'), '') IS NULL
           OR nullif(btrim(rec->>'section'), '') IS NULL
           OR coalesce(rec->>'department', '') <> left(rec->>'course_code', 2)
           OR jsonb_typeof(rec->'meetings') IS DISTINCT FROM 'array'
           OR jsonb_typeof(rec->'credit_hours') IS DISTINCT FROM 'number'
           OR (rec->>'credit_hours')::numeric < 0
           OR (rec->>'credit_hours')::numeric > 999.9 THEN
            RAISE EXCEPTION 'Invalid catalog record: %', rec;
        END IF;
        record_key := (rec->>'term_code') || ':' || (rec->>'crn');
        IF record_key = ANY(seen_keys) THEN
            RAISE EXCEPTION 'Duplicate term/CRN: %', record_key;
        END IF;
        seen_keys := array_append(seen_keys, record_key);

        INSERT INTO public.courses (course_code, title, department)
        VALUES (rec->>'course_code', rec->>'title', rec->>'department')
        ON CONFLICT (course_code, title)
        DO UPDATE SET department = EXCLUDED.department
        RETURNING id INTO course_id_value;

        INSERT INTO public.course_sections (course_id, term_code, crn, section, credit_hours, updated_at)
        VALUES (course_id_value, rec->>'term_code', rec->>'crn', rec->>'section', (rec->>'credit_hours')::numeric, now())
        ON CONFLICT (term_code, crn)
        DO UPDATE SET course_id = EXCLUDED.course_id,
                      section = EXCLUDED.section,
                      credit_hours = EXCLUDED.credit_hours,
                      updated_at = now()
        RETURNING id INTO section_id_value;

        DELETE FROM public.section_meetings WHERE section_id = section_id_value;
        FOR meeting IN SELECT value FROM jsonb_array_elements(rec->'meetings') LOOP
            INSERT INTO public.section_meetings
                (section_id, meeting_order, time_range, days, location, date_range, meeting_type, instructor)
            VALUES
                (section_id_value, (meeting->>'meeting_order')::integer,
                 meeting->>'time_range', meeting->>'days', meeting->>'location',
                 meeting->>'date_range', meeting->>'meeting_type', meeting->>'instructor');
            meetings_total := meetings_total + 1;
        END LOOP;
        total := total + 1;
    END LOOP;
    RETURN jsonb_build_object('sections', total, 'meetings', meetings_total);
END;
$$;

REVOKE ALL ON FUNCTION public.import_semo_catalog(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.import_semo_catalog(jsonb) TO service_role;
