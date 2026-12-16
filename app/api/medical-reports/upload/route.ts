import { randomUUID } from 'node:crypto'
import { cookies } from 'next/headers'
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'
import {
  ELIGIBLE_REPORT_APPOINTMENT_STATUSES,
  MAX_REPORT_ATTACHMENT_BYTES,
  MEDICAL_REPORT_BUCKET,
  MIME_TO_EXT,
  UUID_RE,
  describeMedicalReportError,
  detectAttachmentMimeFromBytes,
  sanitizeDisplayFilename,
} from '@/lib/medical-reports'
import { isTrustedSameOriginRequest } from '@/lib/medical-reports/server'

export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'private, no-store' }

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: NO_STORE })
}

export async function POST(request: NextRequest) {
  if (!isTrustedSameOriginRequest(request)) {
    return jsonError('Invalid request origin.', 403)
  }

  try {
    const cookieStore = await cookies()
    const supabase = createClient(cookieStore)

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return jsonError('Please sign in to upload a report attachment.', 401)
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle()

    if (profileError) {
      return jsonError('Could not verify your account. Please try again.', 500)
    }
    if (profile?.role !== 'doctor') {
      return jsonError('Only doctor accounts can upload report attachments.', 403)
    }

    const { data: doctor, error: doctorError } = await supabase
      .from('doctors')
      .select('id')
      .eq('user_id', user.id)
      .maybeSingle()

    if (doctorError || !doctor) {
      return jsonError('Doctor profile not found.', 403)
    }

    const contentLengthHeader = request.headers.get('content-length')
    if (contentLengthHeader) {
      const declaredLength = Number(contentLengthHeader)
      if (Number.isFinite(declaredLength) && declaredLength > MAX_REPORT_ATTACHMENT_BYTES + 1024 * 1024) {
        return jsonError('Attachments must be 10 MB or smaller.', 413)
      }
    }

    let formData: FormData
    try {
      formData = await request.formData()
    } catch {
      return jsonError('Invalid upload request payload.', 400)
    }
    const rawPatientId = formData.get('patient_id')
    const file = formData.get('file')

    if (typeof rawPatientId !== 'string' || !UUID_RE.test(rawPatientId.trim())) {
      return jsonError('Select a valid patient before attaching a file.', 400)
    }
    const patientId = rawPatientId.trim().toLowerCase()

    if (!(file instanceof File)) {
      return jsonError('Choose a PDF or image file to upload.', 400)
    }
    if (file.size <= 0) {
      return jsonError('The selected file is empty.', 400)
    }
    if (file.size > MAX_REPORT_ATTACHMENT_BYTES) {
      return jsonError('Attachments must be 10 MB or smaller.', 400)
    }

    // Confirm an appointment relationship before storing any file under the patient folder.
    const { data: relationship, error: relError } = await supabase
      .from('appointments')
      .select('id')
      .eq('doctor_id', doctor.id)
      .eq('patient_id', patientId)
      .in('status', [...ELIGIBLE_REPORT_APPOINTMENT_STATUSES])
      .limit(1)
      .maybeSingle()

    if (relError) {
      return jsonError(
        describeMedicalReportError(relError, 'Could not verify patient appointment.'),
        500
      )
    }
    if (!relationship) {
      return jsonError(
        'You can only attach reports for patients with an active or completed appointment.',
        403
      )
    }

    const bytes = new Uint8Array(await file.arrayBuffer())
    if (bytes.byteLength === 0 || bytes.byteLength > MAX_REPORT_ATTACHMENT_BYTES) {
      return jsonError('Attachments must be between 1 byte and 10 MB.', 400)
    }

    const detectedMime = detectAttachmentMimeFromBytes(bytes)
    if (!detectedMime) {
      return jsonError('Only valid PDF, PNG, JPG, or WebP files are allowed.', 400)
    }

    const lowerDeclaredType = file.type.toLowerCase()
    const normalizedDeclaredType =
      lowerDeclaredType === 'image/jpg' ? 'image/jpeg' : lowerDeclaredType
    if (normalizedDeclaredType && normalizedDeclaredType !== detectedMime) {
      return jsonError('File contents do not match the declared file type.', 400)
    }

    const ext = MIME_TO_EXT[detectedMime]
    const objectPath = `${user.id.toLowerCase()}/${patientId}/${randomUUID()}.${ext}`
    const displayName = sanitizeDisplayFilename(file.name, `report.${ext}`)

    const { error: uploadError } = await supabase.storage
      .from(MEDICAL_REPORT_BUCKET)
      .upload(objectPath, bytes, {
        contentType: detectedMime,
        upsert: false,
      })

    if (uploadError) {
      console.error('[medical-reports] attachment upload failed:', uploadError.message)
      return jsonError(
        describeMedicalReportError(uploadError, 'Failed to upload attachment. Please try again.'),
        500
      )
    }

    return NextResponse.json(
      {
        path: objectPath,
        name: displayName,
        mime: detectedMime,
        size: bytes.byteLength,
      },
      { status: 201, headers: NO_STORE }
    )
  } catch (error) {
    console.error(
      '[medical-reports] attachment upload error:',
      error instanceof Error ? error.message : 'unknown'
    )
    return jsonError('Failed to upload attachment. Please try again.', 500)
  }
}
