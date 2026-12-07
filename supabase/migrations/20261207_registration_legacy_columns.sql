-- Legacy registration columns are no longer sent by the current form.
-- Keep them nullable so they cannot reject inserts that use canonical columns.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'student_registrations'
          AND column_name = 'education_department'
    ) THEN
        EXECUTE '
            ALTER TABLE public.student_registrations
            ALTER COLUMN education_department DROP NOT NULL
        ';
    END IF;

    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'student_registrations'
          AND column_name = 'accept_rules'
    ) THEN
        EXECUTE '
            ALTER TABLE public.student_registrations
            ALTER COLUMN accept_rules DROP NOT NULL
        ';
    END IF;
END;
$$;

NOTIFY pgrst, 'reload schema';
