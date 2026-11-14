
-- University course catalog
CREATE TABLE public.courses (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    course_code TEXT NOT NULL,
    title TEXT NOT NULL,
    department TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now(),

    UNIQUE (course_code, title)
);

-- Individual course sections by semester
CREATE TABLE public.course_sections (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    course_id BIGINT NOT NULL
        REFERENCES public.courses(id),
    term_code TEXT NOT NULL,
    crn TEXT NOT NULL,
    section TEXT NOT NULL,
    credit_hours NUMERIC(4,1),
    updated_at TIMESTAMPTZ DEFAULT now(),

    UNIQUE (term_code, crn),
    CHECK (credit_hours >= 0)
);

-- Class meeting information
CREATE TABLE public.section_meetings (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    section_id BIGINT NOT NULL
        REFERENCES public.course_sections(id)
        ON DELETE CASCADE,
    meeting_order INTEGER NOT NULL,
    time_range TEXT,
    days TEXT,
    location TEXT,
    date_range TEXT,
    meeting_type TEXT,
    instructor TEXT,

    UNIQUE (section_id, meeting_order)
);

-- Search performance
CREATE INDEX idx_courses_code
ON public.courses(course_code);

CREATE INDEX idx_sections_term
ON public.course_sections(term_code);

CREATE INDEX idx_meetings_section
ON public.section_meetings(section_id);



ALTER TABLE public.courses
ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.course_sections
ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.section_meetings
ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Read courses"
ON public.courses
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Read course sections"
ON public.course_sections
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Read section meetings"
ON public.section_meetings
FOR SELECT
TO authenticated
USING (true);
