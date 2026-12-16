'use server'

import { revalidatePath, revalidateTag } from 'next/cache'
import { cookies } from 'next/headers'
import { createClient } from '@/utils/supabase/server'
import {
  fail,
  ok,
  optionalString,
  optionalUuid,
  requireString,
  type ActionResult,
} from '@/lib/admin/validation'
import {
  ATTACHMENT_PATH_RE,
  ELIGIBLE_REPORT_APPOINTMENT_STATUSES,
  MAX_REPORT_ATTACHMENT_BYTES,
  MEDICAL_REPORT_BUCKET,
  MIME_TO_EXT,
  describeMedicalReportError,
  isAllowedAttachmentMime,
  isReportType,
  isValidAttachmentPathForDoctor,
  isValidAttachmentPathForPair,
  isValidIsoDate,
  mapMedicalReportRow,
  sanitizeDisplayFilename,
  type AllowedAttachmentMime,
} from '@/lib/medical-reports'
import { MEDICAL_REPORT_SELECT_DOCTOR } from '@/lib/medical-reports/server'
import type { MedicalReport } from '@/lib/types'

type ServerSupabase = ReturnType<typeof createClient>

type DoctorContext =
  | {
      ok: true
      supabase: ServerSupabase
      userId: string
      doctorId: string
    }
  | { ok: false; error: string }

const PHONE_RE = /^[+()\-0-9\s]{6,20}$/

async function getDoctorContext(): Promise<DoctorContext> {
  const cookieStore = await cookies()
  const supabase = createClient(cookieStore)

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return { ok: false, error: 'Your session has expired. Please sign in again.' }
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()

  if (profileError) {
    return { ok: false, error: 'We could not verify your account. Please try again.' }
  }

  if (profile?.role !== 'doctor') {
    return { ok: false, error: 'Only doctor accounts can manage a doctor profile.' }
  }

  // RLS (doctors_select_own) guarantees this can only be the caller's row.
  const { data: doctor, error: doctorError } = await supabase
    .from('doctors')
    .select('id, user_id')
    .eq('user_id', user.id)
    .maybeSingle()

  if (doctorError) {
    return { ok: false, error: 'We could not load your doctor profile. Please try again.' }
  }

  if (!doctor) {
    return { ok: false, error: 'No doctor profile was found for your account.' }
  }

  return { ok: true, supabase, userId: user.id, doctorId: doctor.id }
}

function revalidateDoctorSurfaces(doctorId: string) {
  revalidatePath('/dashboard/doctor')
  revalidatePath('/doctors')
  revalidatePath(`/doctors/${doctorId}`)
  revalidatePath('/hospitals')
  revalidatePath('/')
  // The public doctor profile is wrapped in unstable_cache with this tag.
  revalidateTag(`doctor-${doctorId}`)
  // Hospital lists/pickers are cached by public pages.
  revalidateTag('hospitals')
}

function parseStringArray(value: unknown, maxItems: number, maxLength: number): string[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const result: string[] = []
  for (const item of value) {
    if (typeof item !== 'string') continue
    const trimmed = item.trim()
    if (!trimmed || trimmed.length > maxLength) continue
    const key = trimmed.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    result.push(trimmed)
    if (result.length >= maxItems) break
  }
  return result
}

function boundedInt(value: unknown, min: number, max: number, field: string): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) throw new Error(`${field} must be a number`)
  const rounded = Math.round(n)
  if (rounded < min || rounded > max) {
    throw new Error(`${field} must be between ${min} and ${max}`)
  }
  return rounded
}

// ---------------------------------------------------------------------------
// Doctor profile
// ---------------------------------------------------------------------------

export async function updateDoctorProfileAction(
  input: Record<string, unknown>
): Promise<ActionResult> {
  const ctx = await getDoctorContext()
  if (!ctx.ok) return fail(ctx.error)

  try {
    const fullName = requireString(input.full_name, 'Full name', 120)
    const phone = optionalString(input.phone, 30)
    if (phone && !PHONE_RE.test(phone)) {
      return fail('Enter a valid contact number')
    }

    const bio = optionalString(input.bio, 3000)
    const photoUrl = optionalString(input.photo_url, 1000)
    const qualifications = parseStringArray(input.qualifications, 20, 100)
    if (qualifications.length === 0) {
      return fail('Add at least one qualification')
    }
    const languages = parseStringArray(input.languages, 20, 50)

    const experienceYears = boundedInt(input.experience_years, 0, 80, 'Years of experience')
    const consultationFee = boundedInt(input.consultation_fee, 0, 1000000, 'Consultation fee')
    const specializationId = optionalUuid(input.specialization_id, 'Specialization')

    if (specializationId) {
      const { data: specialty, error: specialtyError } = await ctx.supabase
        .from('specialties')
        .select('id')
        .eq('id', specializationId)
        .maybeSingle()
      if (specialtyError) return fail(specialtyError.message)
      if (!specialty) return fail('The selected specialization could not be found')
    }

    const gender = ['male', 'female', 'other'].includes(String(input.gender))
      ? String(input.gender)
      : null

    // Only the fields a doctor is allowed to own are included. Verification
    // status, user_id, ratings and registration identifiers are never touched.
    const payload: Record<string, unknown> = {
      full_name: fullName,
      photo_url: photoUrl,
      bio,
      qualifications,
      languages,
      specialization_id: specializationId,
      experience_years: experienceYears,
      consultation_fee: consultationFee,
      gender,
    }

    const { data: updated, error: updateError } = await ctx.supabase
      .from('doctors')
      .update(payload)
      .eq('id', ctx.doctorId)
      .eq('user_id', ctx.userId)
      .select('id')
      .maybeSingle()

    if (updateError) return fail(updateError.message)
    if (!updated) {
      return fail('Your doctor profile could not be updated. Please try again.')
    }

    // Keep the account-level profile in sync so the name/phone/photo show up
    // consistently across the app (account page, appointment embeds, etc.).
    const { error: profileError } = await ctx.supabase
      .from('profiles')
      .update({
        full_name: fullName,
        phone,
        avatar_url: photoUrl,
      })
      .eq('id', ctx.userId)

    if (profileError) {
      console.error('[doctor-profile] profile sync failed:', profileError.message)
    }

    revalidateDoctorSurfaces(ctx.doctorId)
    return ok()
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Something went wrong'
    return fail(message)
  }
}

// ---------------------------------------------------------------------------
// Hospital & clinic affiliations
// ---------------------------------------------------------------------------

export async function addHospitalAffiliationAction(input: {
  hospital_id?: unknown
}): Promise<ActionResult> {
  const ctx = await getDoctorContext()
  if (!ctx.ok) return fail(ctx.error)

  try {
    const hospitalId = optionalUuid(input?.hospital_id, 'Hospital')
    if (!hospitalId) return fail('Select a hospital to add')

    const { data: hospital, error: hospitalError } = await ctx.supabase
      .from('hospitals')
      .select('id, name, verification_status, is_active')
      .eq('id', hospitalId)
      .maybeSingle()

    if (hospitalError) return fail(hospitalError.message)
    if (!hospital) return fail('That hospital could not be found')
    if (hospital.is_active === false) {
      return fail('This facility is not currently accepting affiliations')
    }

    const { error } = await ctx.supabase
      .from('doctor_hospitals')
      .insert({ doctor_id: ctx.doctorId, hospital_id: hospitalId })

    if (error) {
      if (error.code === '23505') {
        return fail('You are already affiliated with this hospital')
      }
      if (/row-level security/i.test(error.message)) {
        return fail('You are not allowed to add this affiliation')
      }
      return fail(error.message)
    }

    revalidateDoctorSurfaces(ctx.doctorId)
    return ok()
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Something went wrong'
    return fail(message)
  }
}

export async function removeHospitalAffiliationAction(input: {
  hospital_id?: unknown
}): Promise<ActionResult> {
  const ctx = await getDoctorContext()
  if (!ctx.ok) return fail(ctx.error)

  try {
    const hospitalId = optionalUuid(input?.hospital_id, 'Hospital')
    if (!hospitalId) return fail('Select a hospital to remove')

    const { data: deleted, error } = await ctx.supabase
      .from('doctor_hospitals')
      .delete()
      .eq('doctor_id', ctx.doctorId)
      .eq('hospital_id', hospitalId)
      .select('id')

    if (error) {
      if (/row-level security/i.test(error.message)) {
        return fail('You are not allowed to remove this affiliation')
      }
      return fail(error.message)
    }

    if (!deleted || deleted.length === 0) {
      return fail('Affiliation not found or you do not have permission to remove it')
    }

    // A schedule at a hospital the doctor no longer practises at would keep
    // showing on the public profile — remove those slots as part of the same
    // confirmed action.
    const { error: availabilityError } = await ctx.supabase
      .from('availability')
      .delete()
      .eq('doctor_id', ctx.doctorId)
      .eq('hospital_id', hospitalId)

    if (availabilityError) {
      console.error('[doctor-affiliation] availability cleanup failed:', availabilityError.message)
    }

    revalidateDoctorSurfaces(ctx.doctorId)
    return ok()
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Something went wrong'
    return fail(message)
  }
}

/**
 * Revalidates the public doctor/hospital surfaces after a change that was
 * written directly with the browser client (e.g. editing a pending hospital
 * through the shared Part 1 form modal).
 */
export async function revalidateDoctorSurfacesAction(): Promise<ActionResult> {
  const ctx = await getDoctorContext()
  if (!ctx.ok) return fail(ctx.error)
  revalidateDoctorSurfaces(ctx.doctorId)
  return ok()
}

// ---------------------------------------------------------------------------
// Medical reports
// ---------------------------------------------------------------------------

type ParsedAttachment = {
  attachment_path: string
  attachment_name: string
  attachment_mime: AllowedAttachmentMime
  attachment_size: number
}

function optionalReportText(value: unknown, field: string, maxLength: number): string {
  if (value === null || value === undefined || value === '') return ''
  if (typeof value !== 'string') throw new Error(`${field} must be text`)
  const trimmed = value.trim()
  if (trimmed.length > maxLength) {
    throw new Error(`${field} is too long (max ${maxLength} characters)`)
  }
  return trimmed
}

function parseReportFields(input: Record<string, unknown>) {
  const title = requireString(input.title, 'Report title', 200)
  const reportType = input.report_type ?? 'consultation'
  if (!isReportType(reportType)) {
    throw new Error('Select a valid report type')
  }

  const reportDate = requireString(input.report_date, 'Report date', 20)
  if (!isValidIsoDate(reportDate)) {
    throw new Error('Enter a valid report date')
  }

  const diagnosis = optionalReportText(input.diagnosis, 'Diagnosis', 300)
  const summary = requireString(input.summary, 'Clinical summary', 4000)
  const findings = optionalReportText(input.findings, 'Findings & observations', 4000)
  const prescription = optionalReportText(input.prescription, 'Prescription', 4000)
  const recommendations = optionalReportText(input.recommendations, 'Recommendations', 4000)

  const followUpDate = optionalString(input.follow_up_date, 20)
  if (followUpDate && !isValidIsoDate(followUpDate)) {
    throw new Error('Enter a valid follow-up date')
  }

  return {
    title,
    report_type: reportType,
    report_date: reportDate,
    diagnosis,
    summary,
    findings,
    prescription,
    recommendations,
    follow_up_date: followUpDate,
  }
}

function parseOptionalAttachmentInput(
  input: Record<string, unknown>,
  doctorUserId: string,
  patientId: string
): ParsedAttachment | null {
  const rawPath = input.attachment_path
  const rawName = input.attachment_name
  const rawMime = input.attachment_mime
  const rawSize = input.attachment_size

  const hasAny = [rawPath, rawName, rawMime, rawSize].some(
    (value) => value !== null && value !== undefined && value !== ''
  )
  if (!hasAny) return null

  if (typeof rawPath !== 'string' || !rawPath.trim()) {
    throw new Error('Attachment path is missing')
  }
  const path = rawPath.trim()
  if (!isValidAttachmentPathForPair(path, doctorUserId, patientId)) {
    throw new Error('Invalid attachment reference for this patient')
  }

  if (!isAllowedAttachmentMime(rawMime)) {
    throw new Error('Only PDF, PNG, JPG, or WebP attachments are allowed')
  }

  const match = ATTACHMENT_PATH_RE.exec(path)
  const expectedExt = MIME_TO_EXT[rawMime]
  if (!match || match[4] !== expectedExt) {
    throw new Error('Attachment file type does not match the uploaded file')
  }

  const size = typeof rawSize === 'number' ? rawSize : Number(rawSize)
  if (!Number.isInteger(size) || size <= 0 || size > MAX_REPORT_ATTACHMENT_BYTES) {
    throw new Error('Attachment size must be between 1 byte and 10 MB')
  }

  if (typeof rawName !== 'string' || !rawName.trim()) {
    throw new Error('Attachment file name is missing')
  }
  const name = sanitizeDisplayFilename(rawName, `report.${expectedExt}`)

  return {
    attachment_path: path,
    attachment_name: name,
    attachment_mime: rawMime,
    attachment_size: size,
  }
}

async function isAttachmentPathInUse(
  supabase: ServerSupabase,
  path: string,
  options?: { excludeReportId?: string; failClosed?: boolean }
): Promise<boolean> {
  let query = supabase
    .from('medical_reports')
    .select('id')
    .eq('attachment_path', path)
    .limit(1)
  if (options?.excludeReportId) {
    query = query.neq('id', options.excludeReportId)
  }
  const { data, error } = await query.maybeSingle()
  if (error) {
    if (options?.failClosed) return true
    throw new Error(describeMedicalReportError(error, 'Could not verify uploaded attachment.'))
  }
  return Boolean(data)
}

async function removeStorageObjectIfUnused(
  supabase: ServerSupabase,
  doctorUserId: string,
  path: string | null | undefined
): Promise<void> {
  if (!path || !isValidAttachmentPathForDoctor(path, doctorUserId)) return
  const stillReferenced = await isAttachmentPathInUse(supabase, path, { failClosed: true })
  if (stillReferenced) return

  const { error } = await supabase.storage.from(MEDICAL_REPORT_BUCKET).remove([path])
  if (error) {
    console.error('[medical-reports] attachment cleanup failed:', error.message)
  }
}

async function verifyDoctorPatientAppointment(
  supabase: ServerSupabase,
  doctorId: string,
  patientId: string,
  appointmentId: string | null
): Promise<void> {
  if (appointmentId) {
    const { data, error } = await supabase
      .from('appointments')
      .select('id')
      .eq('id', appointmentId)
      .eq('doctor_id', doctorId)
      .eq('patient_id', patientId)
      .in('status', [...ELIGIBLE_REPORT_APPOINTMENT_STATUSES])
      .maybeSingle()

    if (error) {
      throw new Error(describeMedicalReportError(error, 'Could not verify the selected appointment.'))
    }
    if (!data) {
      throw new Error('The selected appointment is not an eligible visit for this patient.')
    }
    return
  }

  const { data, error } = await supabase
    .from('appointments')
    .select('id')
    .eq('doctor_id', doctorId)
    .eq('patient_id', patientId)
    .in('status', [...ELIGIBLE_REPORT_APPOINTMENT_STATUSES])
    .limit(1)
    .maybeSingle()

  if (error) {
    throw new Error(describeMedicalReportError(error, 'Could not verify patient appointment.'))
  }
  if (!data) {
    throw new Error(
      'You can only give reports to patients who have an active or completed appointment with you.'
    )
  }
}

export async function createMedicalReportAction(
  input: Record<string, unknown>
): Promise<ActionResult<MedicalReport>> {
  const ctx = await getDoctorContext()
  if (!ctx.ok) return fail(ctx.error)

  let newlyUploadedPath: string | null = null
  try {
    const rawPatientId = optionalUuid(input?.patient_id, 'Patient')
    if (!rawPatientId) return fail('Select a patient for this report')
    const patientId = rawPatientId.toLowerCase()

    const attachment = parseOptionalAttachmentInput(input, ctx.userId, patientId)
    if (attachment) {
      if (await isAttachmentPathInUse(ctx.supabase, attachment.attachment_path)) {
        return fail('This attachment is already linked to another report.')
      }
      newlyUploadedPath = attachment.attachment_path
    }

    const appointmentId = optionalUuid(input?.appointment_id, 'Appointment')?.toLowerCase() ?? null
    const fields = parseReportFields(input)

    await verifyDoctorPatientAppointment(ctx.supabase, ctx.doctorId, patientId, appointmentId)

    const { data: created, error } = await ctx.supabase
      .from('medical_reports')
      .insert({
        doctor_id: ctx.doctorId,
        patient_id: patientId,
        appointment_id: appointmentId,
        ...fields,
        attachment_path: attachment?.attachment_path ?? null,
        attachment_name: attachment?.attachment_name ?? null,
        attachment_mime: attachment?.attachment_mime ?? null,
        attachment_size: attachment?.attachment_size ?? null,
      })
      .select(MEDICAL_REPORT_SELECT_DOCTOR)
      .single()

    if (error || !created) {
      if (newlyUploadedPath) {
        await removeStorageObjectIfUnused(ctx.supabase, ctx.userId, newlyUploadedPath)
      }
      console.error('[medical-reports] create failed:', error?.message ?? 'no row returned')
      return fail(describeMedicalReportError(error, 'Could not save medical report. Please try again.'))
    }

    revalidatePath('/dashboard/doctor')
    revalidatePath('/dashboard/patient')
    return ok(mapMedicalReportRow(created as unknown as Record<string, unknown>))
  } catch (err) {
    if (newlyUploadedPath) {
      await removeStorageObjectIfUnused(ctx.supabase, ctx.userId, newlyUploadedPath)
    }
    const message = err instanceof Error ? err.message : 'Something went wrong'
    return fail(message)
  }
}

export async function updateMedicalReportAction(
  input: Record<string, unknown>
): Promise<ActionResult<MedicalReport>> {
  const ctx = await getDoctorContext()
  if (!ctx.ok) return fail(ctx.error)

  let newlyUploadedPath: string | null = null
  try {
    const reportId = optionalUuid(input?.id, 'Report')?.toLowerCase()
    if (!reportId) return fail('Report not found')

    const { data: existing, error: fetchError } = await ctx.supabase
      .from('medical_reports')
      .select('id, doctor_id, patient_id, attachment_path')
      .eq('id', reportId)
      .eq('doctor_id', ctx.doctorId)
      .maybeSingle()

    if (fetchError) {
      console.error('[medical-reports] lookup failed:', fetchError.message)
      return fail(describeMedicalReportError(fetchError, 'Could not load medical report.'))
    }
    if (!existing) {
      return fail('Report not found or you do not have permission to edit it.')
    }

    const patientId = String(existing.patient_id).toLowerCase()

    const attachmentAction =
      typeof input.attachment_action === 'string' ? input.attachment_action : 'keep'
    if (
      attachmentAction !== 'keep' &&
      attachmentAction !== 'remove' &&
      attachmentAction !== 'replace'
    ) {
      return fail('Invalid attachment option.')
    }

    let replacement: ParsedAttachment | null = null
    if (attachmentAction === 'replace') {
      replacement = parseOptionalAttachmentInput(input, ctx.userId, patientId)
      if (!replacement) {
        return fail('Please upload a replacement attachment.')
      }
      if (
        await isAttachmentPathInUse(ctx.supabase, replacement.attachment_path, {
          excludeReportId: reportId,
        })
      ) {
        return fail('This attachment is already linked to another report.')
      }
      if (replacement.attachment_path !== existing.attachment_path) {
        newlyUploadedPath = replacement.attachment_path
      }
    }

    const appointmentId = optionalUuid(input?.appointment_id, 'Appointment')?.toLowerCase() ?? null
    const fields = parseReportFields(input)

    if (appointmentId) {
      await verifyDoctorPatientAppointment(ctx.supabase, ctx.doctorId, patientId, appointmentId)
    }

    // doctor_id and patient_id are intentionally omitted (and locked by DB trigger).
    const payload: Record<string, unknown> = {
      appointment_id: appointmentId,
      ...fields,
    }

    if (attachmentAction === 'replace' && replacement) {
      payload.attachment_path = replacement.attachment_path
      payload.attachment_name = replacement.attachment_name
      payload.attachment_mime = replacement.attachment_mime
      payload.attachment_size = replacement.attachment_size
    } else if (attachmentAction === 'remove') {
      payload.attachment_path = null
      payload.attachment_name = null
      payload.attachment_mime = null
      payload.attachment_size = null
    }

    const { data: updated, error: updateError } = await ctx.supabase
      .from('medical_reports')
      .update(payload)
      .eq('id', reportId)
      .eq('doctor_id', ctx.doctorId)
      .select(MEDICAL_REPORT_SELECT_DOCTOR)
      .maybeSingle()

    if (updateError || !updated) {
      if (newlyUploadedPath) {
        await removeStorageObjectIfUnused(ctx.supabase, ctx.userId, newlyUploadedPath)
      }
      console.error('[medical-reports] update failed:', updateError?.message ?? 'no row returned')
      return fail(
        describeMedicalReportError(updateError, 'Could not update medical report. Please try again.')
      )
    }

    const oldPath = typeof existing.attachment_path === 'string' ? existing.attachment_path : null
    const replacedOld =
      oldPath &&
      (attachmentAction === 'remove' ||
        (attachmentAction === 'replace' && replacement && replacement.attachment_path !== oldPath))
    if (replacedOld) {
      await removeStorageObjectIfUnused(ctx.supabase, ctx.userId, oldPath)
    }

    revalidatePath('/dashboard/doctor')
    revalidatePath('/dashboard/patient')
    return ok(mapMedicalReportRow(updated as unknown as Record<string, unknown>))
  } catch (err) {
    if (newlyUploadedPath) {
      await removeStorageObjectIfUnused(ctx.supabase, ctx.userId, newlyUploadedPath)
    }
    const message = err instanceof Error ? err.message : 'Something went wrong'
    return fail(message)
  }
}

export async function deleteMedicalReportAction(input: {
  id?: unknown
}): Promise<ActionResult> {
  const ctx = await getDoctorContext()
  if (!ctx.ok) return fail(ctx.error)

  try {
    const reportId = optionalUuid(input?.id, 'Report')?.toLowerCase()
    if (!reportId) return fail('Report not found')

    const { data: deleted, error } = await ctx.supabase
      .from('medical_reports')
      .delete()
      .eq('id', reportId)
      .eq('doctor_id', ctx.doctorId)
      .select('id, attachment_path')
      .maybeSingle()

    if (error) {
      console.error('[medical-reports] delete failed:', error.message)
      return fail(describeMedicalReportError(error, 'Could not delete medical report.'))
    }
    if (!deleted) {
      return fail('Report not found or you do not have permission to delete it.')
    }

    if (typeof deleted.attachment_path === 'string' && deleted.attachment_path) {
      await removeStorageObjectIfUnused(ctx.supabase, ctx.userId, deleted.attachment_path)
    }

    revalidatePath('/dashboard/doctor')
    revalidatePath('/dashboard/patient')
    return ok()
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Something went wrong'
    return fail(message)
  }
}
