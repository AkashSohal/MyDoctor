import type { MedicalReport, MedicalReportType } from '@/lib/types'

export const MEDICAL_REPORT_BUCKET = 'medical-reports'
export const MAX_REPORT_ATTACHMENT_BYTES = 10 * 1024 * 1024 // 10 MB

export const ALLOWED_ATTACHMENT_MIMES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
] as const

export type AllowedAttachmentMime = (typeof ALLOWED_ATTACHMENT_MIMES)[number]

export const MIME_TO_EXT: Record<AllowedAttachmentMime, 'pdf' | 'png' | 'jpg' | 'webp'> = {
  'application/pdf': 'pdf',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
}

export const ELIGIBLE_REPORT_APPOINTMENT_STATUSES = [
  'pending',
  'confirmed',
  'completed',
] as const

export const REPORT_TYPES: ReadonlyArray<{
  value: MedicalReportType
  label: string
  variant: 'default' | 'success' | 'warning' | 'danger' | 'info' | 'outline'
}> = [
  { value: 'consultation', label: 'Consultation', variant: 'default' },
  { value: 'lab', label: 'Lab Report', variant: 'info' },
  { value: 'prescription', label: 'Prescription', variant: 'success' },
  { value: 'imaging', label: 'Imaging / Scan', variant: 'warning' },
  { value: 'discharge', label: 'Discharge Summary', variant: 'outline' },
  { value: 'follow_up', label: 'Follow-up', variant: 'default' },
  { value: 'other', label: 'Other', variant: 'outline' },
]

export const REPORT_TYPE_META: Record<
  MedicalReportType,
  { label: string; variant: 'default' | 'success' | 'warning' | 'danger' | 'info' | 'outline' }
> = {
  consultation: { label: 'Consultation', variant: 'default' },
  lab: { label: 'Lab Report', variant: 'info' },
  prescription: { label: 'Prescription', variant: 'success' },
  imaging: { label: 'Imaging / Scan', variant: 'warning' },
  discharge: { label: 'Discharge Summary', variant: 'outline' },
  follow_up: { label: 'Follow-up', variant: 'default' },
  other: { label: 'Other', variant: 'outline' },
}

export const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/

export const ATTACHMENT_PATH_RE =
  /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.(pdf|png|jpg|webp)$/

export function isReportType(value: unknown): value is MedicalReportType {
  return typeof value === 'string' && value in REPORT_TYPE_META
}

export function isAllowedAttachmentMime(value: unknown): value is AllowedAttachmentMime {
  return (
    typeof value === 'string' &&
    (ALLOWED_ATTACHMENT_MIMES as readonly string[]).includes(value)
  )
}

export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  if (year < 1900 || year > 2100) return false
  const parsed = new Date(Date.UTC(year, month - 1, day))
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  )
}

export function todayIsoDate(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function formatCalendarDate(value: string | null | undefined): string {
  if (!value) return '—'
  if (ISO_DATE_RE.test(value)) {
    const [year, month, day] = value.split('-').map(Number)
    return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    })
  }
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return '—'
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export function isValidAttachmentPathForPair(
  path: string,
  doctorUserId: string,
  patientId: string
): boolean {
  const match = ATTACHMENT_PATH_RE.exec(path)
  if (!match) return false
  return (
    match[1] === doctorUserId.toLowerCase() &&
    match[2] === patientId.toLowerCase()
  )
}

export function isValidAttachmentPathForDoctor(
  path: string,
  doctorUserId: string
): boolean {
  const match = ATTACHMENT_PATH_RE.exec(path)
  if (!match) return false
  return match[1] === doctorUserId.toLowerCase()
}

export function sanitizeDisplayFilename(raw: string, fallback = 'report-attachment'): string {
  const base = raw
    .replace(/\\/g, '/')
    .split('/')
    .pop()
    ?.replace(/[\u0000-\u001f\u007f<>:"|?*]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!base || base === '.' || base === '..') return fallback
  return base.slice(0, 200)
}

export function formatFileSize(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/** Verify actual file signature bytes rather than trusting the filename or MIME header alone. */
export function detectAttachmentMimeFromBytes(bytes: Uint8Array): AllowedAttachmentMime | null {
  if (bytes.length < 12) return null

  // PDF: %PDF-
  if (
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  ) {
    return 'application/pdf'
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png'
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg'
  }

  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp'
  }

  return null
}

export function isMissingMedicalReportsTableError(
  error: { code?: string; message?: string } | null | undefined
): boolean {
  if (!error) return false
  const code = error.code ?? ''
  const message = error.message ?? ''
  return (
    code === 'PGRST205' ||
    code === '42P01' ||
    /schema cache|relation ["']?(?:public\.)?medical_reports["']? does not exist|could not find the table/i.test(
      message
    )
  )
}

export function describeMedicalReportError(error: unknown, fallback: string): string {
  const err = error as { code?: string; message?: string } | null
  const code = err?.code ?? ''
  const message = err?.message ?? ''

  if (code === 'SERVICE_UNAVAILABLE' || /not configured/i.test(message)) {
    return 'Database connection is not configured yet.'
  }
  if (isMissingMedicalReportsTableError(err) || /bucket.*not found/i.test(message)) {
    return 'Medical reports storage is not set up yet. Apply the latest database migration first.'
  }
  if (code === '42501' || /row-level security|permission denied/i.test(message)) {
    return 'You do not have permission to perform this action on this report.'
  }
  if (code === '23503') {
    return 'The selected patient or appointment could not be found.'
  }
  if (code === '23514') {
    return 'Please check the report details and ensure all required fields are valid.'
  }
  if (/failed to fetch|networkerror|fetch failed/i.test(message)) {
    return 'Could not reach the server. Please check your connection and try again.'
  }
  return fallback
}

function unwrapEmbed<T>(value: unknown): T | null {
  if (!value) return null
  if (Array.isArray(value)) return (value[0] as T | undefined) ?? null
  return value as T
}

/**
 * Normalizes a Supabase medical_reports row for client consumption.
 * Intentionally omits raw storage object paths; callers only receive
 * `has_attachment` plus display metadata and access files via `/api/medical-reports/[id]/attachment`.
 */
export function mapMedicalReportRow(raw: Record<string, unknown>): MedicalReport {
  const rawDoctor = unwrapEmbed<Record<string, unknown>>(raw.doctor)
  const rawPatient = unwrapEmbed<Record<string, unknown>>(raw.patient)
  const rawAppointment = unwrapEmbed<Record<string, unknown>>(raw.appointment)

  const doctor = rawDoctor
    ? {
        id: typeof rawDoctor.id === 'string' ? rawDoctor.id : undefined,
        full_name: typeof rawDoctor.full_name === 'string' ? rawDoctor.full_name : null,
        photo_url: typeof rawDoctor.photo_url === 'string' ? rawDoctor.photo_url : null,
        medical_registration_number:
          typeof rawDoctor.medical_registration_number === 'string'
            ? rawDoctor.medical_registration_number
            : null,
        specialization: unwrapEmbed<{ name?: string | null }>(rawDoctor.specialization),
      }
    : null

  const patient = rawPatient
    ? {
        full_name: typeof rawPatient.full_name === 'string' ? rawPatient.full_name : null,
        phone: typeof rawPatient.phone === 'string' ? rawPatient.phone : null,
        email: typeof rawPatient.email === 'string' ? rawPatient.email : null,
        avatar_url: typeof rawPatient.avatar_url === 'string' ? rawPatient.avatar_url : null,
      }
    : null

  const appointment =
    rawAppointment && typeof rawAppointment.id === 'string'
      ? {
          id: rawAppointment.id,
          appointment_date:
            typeof rawAppointment.appointment_date === 'string'
              ? rawAppointment.appointment_date
              : '',
          appointment_time:
            typeof rawAppointment.appointment_time === 'string'
              ? rawAppointment.appointment_time
              : '',
          status: typeof rawAppointment.status === 'string' ? rawAppointment.status : null,
          hospital: unwrapEmbed<{ name?: string | null; address?: string | null }>(
            rawAppointment.hospital
          ),
        }
      : null

  const reportType = isReportType(raw.report_type) ? raw.report_type : 'consultation'
  const hasAttachment =
    typeof raw.attachment_path === 'string' && raw.attachment_path.length > 0

  return {
    id: String(raw.id ?? ''),
    doctor_id: String(raw.doctor_id ?? ''),
    patient_id: String(raw.patient_id ?? ''),
    appointment_id: typeof raw.appointment_id === 'string' ? raw.appointment_id : null,
    title: typeof raw.title === 'string' ? raw.title : '',
    report_type: reportType,
    report_date: typeof raw.report_date === 'string' ? raw.report_date : '',
    diagnosis: typeof raw.diagnosis === 'string' ? raw.diagnosis : '',
    summary: typeof raw.summary === 'string' ? raw.summary : '',
    findings: typeof raw.findings === 'string' ? raw.findings : '',
    prescription: typeof raw.prescription === 'string' ? raw.prescription : '',
    recommendations: typeof raw.recommendations === 'string' ? raw.recommendations : '',
    follow_up_date: typeof raw.follow_up_date === 'string' ? raw.follow_up_date : null,
    has_attachment: hasAttachment,
    attachment_name:
      hasAttachment && typeof raw.attachment_name === 'string' ? raw.attachment_name : null,
    attachment_mime:
      hasAttachment && typeof raw.attachment_mime === 'string' ? raw.attachment_mime : null,
    attachment_size:
      hasAttachment && typeof raw.attachment_size === 'number' ? raw.attachment_size : null,
    created_at: typeof raw.created_at === 'string' ? raw.created_at : '',
    updated_at: typeof raw.updated_at === 'string' ? raw.updated_at : '',
    doctor,
    patient,
    appointment,
  }
}

export function buildPlainTextReport(
  report: MedicalReport,
  labels?: { doctorName?: string; doctorSpecialty?: string; patientName?: string }
): string {
  const typeLabel = REPORT_TYPE_META[report.report_type]?.label ?? 'Report'
  const lines: string[] = [
    'MYDOCTOR — MEDICAL REPORT',
    '='.repeat(40),
    `Title: ${report.title}`,
    `Type: ${typeLabel}`,
    `Report Date: ${formatCalendarDate(report.report_date)}`,
  ]

  const doctorName = labels?.doctorName || report.doctor?.full_name
  if (doctorName) {
    const spec = labels?.doctorSpecialty || report.doctor?.specialization?.name
    lines.push(`Doctor: ${doctorName}${spec ? ` (${spec})` : ''}`)
  }
  if (report.doctor?.medical_registration_number) {
    lines.push(`Registration No.: ${report.doctor.medical_registration_number}`)
  }

  const patientName = labels?.patientName || report.patient?.full_name
  if (patientName) {
    lines.push(`Patient: ${patientName}`)
  }

  if (report.appointment?.appointment_date) {
    const hospital = report.appointment.hospital?.name
    lines.push(
      `Visit Date: ${formatCalendarDate(report.appointment.appointment_date)}${hospital ? ` — ${hospital}` : ''}`
    )
  }

  const pushSection = (heading: string, content: string | null | undefined) => {
    const trimmed = content?.trim()
    if (!trimmed) return
    lines.push('', heading.toUpperCase(), '-'.repeat(heading.length), trimmed)
  }

  pushSection('Diagnosis / Impression', report.diagnosis)
  pushSection('Clinical Summary', report.summary)
  pushSection('Findings & Observations', report.findings)
  pushSection('Prescription / Medications', report.prescription)
  pushSection('Recommendations & Advice', report.recommendations)

  if (report.follow_up_date) {
    pushSection('Follow-up Date', formatCalendarDate(report.follow_up_date))
  }

  if (report.has_attachment && report.attachment_name) {
    pushSection('Attached File', report.attachment_name)
  }

  lines.push(
    '',
    '-'.repeat(40),
    'Issued directly by the consulting doctor for the patient’s records.'
  )

  return lines.join('\n')
}
