CREATE OR REPLACE FUNCTION public.search_catalog_course_ids(
    p_term_code text,
    p_query text DEFAULT '',
    p_offset integer DEFAULT 0,
    p_limit integer DEFAULT 26
)
RETURNS TABLE(course_id bigint, search_position bigint)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
    WITH search_input AS (
        SELECT
            coalesce(p_query, '') AS search_text,
            pg_catalog.upper(
                pg_catalog.regexp_replace(coalesce(p_query, ''), '[[:space:]-]', '', 'g')
            ) AS code_text
    ),
    matching_courses AS (
        SELECT
            c.id,
            c.course_code,
            c.title,
            (
                pg_catalog.length(pg_catalog.btrim(input.search_text)) >= 2
                AND input.code_text <> ''
                AND c.course_code ILIKE '%' || input.code_text || '%'
            ) AS code_match
        FROM public.courses AS c
        CROSS JOIN search_input AS input
        WHERE EXISTS (
            SELECT 1
            FROM public.course_sections AS section
            WHERE section.course_id = c.id
              AND section.term_code = p_term_code
        )
          AND (
              pg_catalog.length(pg_catalog.btrim(input.search_text)) < 2
              OR (
                  input.code_text <> ''
                  AND c.course_code ILIKE '%' || input.code_text || '%'
              )
              OR c.title ILIKE '%' || input.search_text || '%'
          )
    ),
    ranked_courses AS (
        SELECT
            matching_courses.id,
            pg_catalog.row_number() OVER (
                ORDER BY matching_courses.code_match DESC, matching_courses.course_code, matching_courses.title
            ) AS search_position
        FROM matching_courses
    ), page_bounds AS (
        SELECT
            CASE
                WHEN p_offset IS NULL OR p_offset < 0 THEN 0
                ELSE p_offset
            END AS page_offset,
            CASE
                WHEN p_limit IS NULL OR p_limit < 1 THEN 1
                WHEN p_limit > 101 THEN 101
                ELSE p_limit
            END AS page_size
    )
    SELECT ranked_courses.id, ranked_courses.search_position
    FROM ranked_courses
    CROSS JOIN page_bounds
    WHERE ranked_courses.search_position > page_bounds.page_offset
      AND ranked_courses.search_position <= page_bounds.page_offset + page_bounds.page_size
    ORDER BY ranked_courses.search_position;
$$;

REVOKE ALL ON FUNCTION public.search_catalog_course_ids(text, text, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.search_catalog_course_ids(text, text, integer, integer) TO authenticated;
