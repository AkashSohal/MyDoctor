-- =============================================================================
-- Doctor-to-Patient Medical Reports
-- =============================================================================
-- HOW TO APPLY:
--   Supabase Dashboard -> SQL Editor -> New query -> paste this file -> Run.
--
-- SAFETY:
--   * Idempotent: guarded with IF NOT EXISTS / CREATE OR REPLACE / DROP POLICY
--     IF EXISTS checks so re-running changes nothing.
--   * Creates NO demo data and touches NO existing rows or tables.
--   * Note: public.reports already stores review moderation reports, so patient
--     clinical reports live in public.medical_reports.
--   * Privacy: following MyDoctor's admin privacy guarantee, medical reports
--     are readable ONLY by the issuing doctor and the receiving patient.
--     Neither anon nor admin roles have access, and the attachment storage
--     bucket is strictly private (public = false).
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. public.medical_reports
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.medical_reports (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id         UUID NOT NULL REFERENCES public.doctors (id) ON DELETE CASCADE,
  patient_id        UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  appointment_id    UUID REFERENCES public.appointments (id) ON DELETE SET NULL,
  title             TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 200),
  report_type       TEXT NOT NULL DEFAULT 'consultation'
                    CHECK (report_type IN (
                      'consultation',
                      'lab',
                      'prescription',
                      'imaging',
                      'discharge',
                      'follow_up',
                      'other'
                    )),
  report_date       DATE NOT NULL DEFAULT CURRENT_DATE,
  diagnosis         TEXT NOT NULL DEFAULT '' CHECK (char_length(diagnosis) <= 300),
  summary           TEXT NOT NULL CHECK (char_length(btrim(summary)) BETWEEN 1 AND 4000),
  findings          TEXT NOT NULL DEFAULT '' CHECK (char_length(findings) <= 4000),
  prescription      TEXT NOT NULL DEFAULT '' CHECK (char_length(prescription) <= 4000),
  recommendations   TEXT NOT NULL DEFAULT '' CHECK (char_length(recommendations) <= 4000),
  follow_up_date    DATE,
  attachment_path   TEXT
                    CHECK (
                      attachment_path IS NULL
                      OR attachment_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|png|jpg|webp)$'
                    ),
  attachment_name   TEXT CHECK (attachment_name IS NULL OR char_length(attachment_name) <= 255),
  attachment_mime   TEXT
                    CHECK (
                      attachment_mime IS NULL
                      OR attachment_mime IN ('application/pdf', 'image/png', 'image/jpeg', 'image/webp')
                    ),
  attachment_size   INTEGER
                    CHECK (
                      attachment_size IS NULL
                      OR (attachment_size > 0 AND attachment_size <= 10485760)
                    ),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT medical_reports_attachment_consistency CHECK (
    (attachment_path IS NULL AND attachment_name IS NULL AND attachment_mime IS NULL AND attachment_size IS NULL)
    OR (attachment_path IS NOT NULL AND attachment_name IS NOT NULL AND attachment_mime IS NOT NULL AND attachment_size IS NOT NULL)
  )
);

COMMENT ON TABLE public.medical_reports IS
  'Private clinical reports issued by a doctor to a patient. RLS allows access only to the issuing doctor and the receiving patient.';

CREATE INDEX IF NOT EXISTS medical_reports_doctor_id_idx
  ON public.medical_reports (doctor_id, report_date DESC, created_at DESC);

CREATE INDEX IF NOT EXISTS medical_reports_patient_id_idx
  ON public.medical_reports (patient_id, report_date DESC, created_at DESC);

CREATE INDEX IF NOT EXISTS medical_reports_appointment_id_idx
  ON public.medical_reports (appointment_id)
  WHERE appointment_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS medical_reports_attachment_path_idx
  ON public.medical_reports (attachment_path)
  WHERE attachment_path IS NOT NULL;

-- ---------------------------------------------------------------------------
-- 2. Triggers: updated_at + immutable ownership columns
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regprocedure('public.handle_updated_at()') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS medical_reports_updated_at ON public.medical_reports;
    CREATE TRIGGER medical_reports_updated_at
      BEFORE UPDATE ON public.medical_reports
      FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.protect_medical_report_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.doctor_id IS DISTINCT FROM OLD.doctor_id THEN
    RAISE EXCEPTION 'Cannot change the issuing doctor of a medical report';
  END IF;

  IF NEW.patient_id IS DISTINCT FROM OLD.patient_id THEN
    RAISE EXCEPTION 'Cannot reassign a medical report to another patient';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS medical_reports_protect_update ON public.medical_reports;
CREATE TRIGGER medical_reports_protect_update
  BEFORE UPDATE ON public.medical_reports
  FOR EACH ROW EXECUTE FUNCTION public.protect_medical_report_update();

-- ---------------------------------------------------------------------------
-- 3. Row Level Security on public.medical_reports
-- ---------------------------------------------------------------------------
ALTER TABLE public.medical_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS medical_reports_select_doctor ON public.medical_reports;
CREATE POLICY medical_reports_select_doctor
  ON public.medical_reports
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.doctors d
      WHERE d.id = doctor_id AND d.user_id = (select auth.uid())
    )
  );

DROP POLICY IF EXISTS medical_reports_select_patient ON public.medical_reports;
CREATE POLICY medical_reports_select_patient
  ON public.medical_reports
  FOR SELECT TO authenticated
  USING (patient_id = (select auth.uid()));

DROP POLICY IF EXISTS medical_reports_insert_doctor ON public.medical_reports;
CREATE POLICY medical_reports_insert_doctor
  ON public.medical_reports
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.doctors d
      WHERE d.id = doctor_id AND d.user_id = (select auth.uid())
    )
    AND (
      (
        appointment_id IS NOT NULL
        AND EXISTS (
          SELECT 1 FROM public.appointments a
          WHERE a.id = appointment_id
            AND a.doctor_id = medical_reports.doctor_id
            AND a.patient_id = medical_reports.patient_id
            AND a.status IN ('pending', 'confirmed', 'completed')
        )
      )
      OR (
        appointment_id IS NULL
        AND EXISTS (
          SELECT 1 FROM public.appointments a
          WHERE a.doctor_id = medical_reports.doctor_id
            AND a.patient_id = medical_reports.patient_id
            AND a.status IN ('pending', 'confirmed', 'completed')
        )
      )
    )
    AND (
      attachment_path IS NULL
      OR (
        split_part(attachment_path, '/', 1) = (select auth.uid())::text
        AND split_part(attachment_path, '/', 2) = patient_id::text
      )
    )
  );

DROP POLICY IF EXISTS medical_reports_update_doctor ON public.medical_reports;
CREATE POLICY medical_reports_update_doctor
  ON public.medical_reports
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.doctors d
      WHERE d.id = doctor_id AND d.user_id = (select auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.doctors d
      WHERE d.id = doctor_id AND d.user_id = (select auth.uid())
    )
    AND (
      appointment_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.appointments a
        WHERE a.id = appointment_id
          AND a.doctor_id = medical_reports.doctor_id
          AND a.patient_id = medical_reports.patient_id
          AND a.status IN ('pending', 'confirmed', 'completed')
      )
    )
    AND (
      attachment_path IS NULL
      OR (
        split_part(attachment_path, '/', 1) = (select auth.uid())::text
        AND split_part(attachment_path, '/', 2) = patient_id::text
      )
    )
  );

DROP POLICY IF EXISTS medical_reports_delete_doctor ON public.medical_reports;
CREATE POLICY medical_reports_delete_doctor
  ON public.medical_reports
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.doctors d
      WHERE d.id = doctor_id AND d.user_id = (select auth.uid())
    )
  );

-- Explicit grants (anon receives nothing)
GRANT USAGE ON SCHEMA public TO authenticated;
REVOKE ALL ON public.medical_reports FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.medical_reports TO authenticated;

-- ---------------------------------------------------------------------------
-- 4. Private Storage bucket for optional report attachments (PDF / images)
--    Path convention: <doctor_user_uid>/<patient_uid>/<file_uuid>.<ext>
-- ---------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'medical-reports',
  'medical-reports',
  false,
  10485760, -- 10 MB
  ARRAY['application/pdf', 'image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
  SET public = false,
      file_size_limit = 10485760,
      allowed_mime_types = ARRAY['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];

DROP POLICY IF EXISTS "medical_reports_storage_insert_doctor" ON storage.objects;
CREATE POLICY "medical_reports_storage_insert_doctor"
  ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'medical-reports'
    AND (storage.foldername(name))[1] = (select auth.uid())::text
    AND EXISTS (
      SELECT 1
      FROM public.doctors d
      JOIN public.appointments a ON a.doctor_id = d.id
      WHERE d.user_id = (select auth.uid())
        AND a.patient_id::text = (storage.foldername(name))[2]
        AND a.status IN ('pending', 'confirmed', 'completed')
    )
  );

DROP POLICY IF EXISTS "medical_reports_storage_select_doctor" ON storage.objects;
CREATE POLICY "medical_reports_storage_select_doctor"
  ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'medical-reports'
    AND (storage.foldername(name))[1] = (select auth.uid())::text
  );

DROP POLICY IF EXISTS "medical_reports_storage_select_patient" ON storage.objects;
CREATE POLICY "medical_reports_storage_select_patient"
  ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'medical-reports'
    AND (storage.foldername(name))[2] = (select auth.uid())::text
    AND EXISTS (
      SELECT 1 FROM public.medical_reports mr
      WHERE mr.attachment_path = name
        AND mr.patient_id = (select auth.uid())
    )
  );

DROP POLICY IF EXISTS "medical_reports_storage_delete_doctor" ON storage.objects;
CREATE POLICY "medical_reports_storage_delete_doctor"
  ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'medical-reports'
    AND (storage.foldername(name))[1] = (select auth.uid())::text
  );
