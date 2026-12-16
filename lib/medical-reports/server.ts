import 'server-only'
import type { NextRequest } from 'next/server'

const REPORT_BASE_COLUMNS = `
  id,
  doctor_id,
  patient_id,
  appointment_id,
  title,
  report_type,
  report_date,
  diagnosis,
  summary,
  findings,
  prescription,
  recommendations,
  follow_up_date,
  attachment_path,
  attachment_name,
  attachment_mime,
  attachment_size,
  created_at,
  updated_at
`

export const MEDICAL_REPORT_SELECT_DOCTOR = `
  ${REPORT_BASE_COLUMNS},
  patient:profiles(full_name, phone, email, avatar_url),
  appointment:appointments(id, appointment_date, appointment_time, status, hospital:hospitals(name))
`

export const MEDICAL_REPORT_SELECT_PATIENT = `
  ${REPORT_BASE_COLUMNS},
  doctor:doctors(id, full_name, photo_url, medical_registration_number, specialization:specialties(name)),
  appointment:appointments(id, appointment_date, appointment_time, status, hospital:hospitals(name, address))
`

/**
 * CSRF guard for cookie-authenticated POST/PUT/PATCH/DELETE route handlers.
 * Rejects any cross-origin browser request and requires either a matching
 * Origin header or an explicit non-simple X-Requested-With header.
 */
export function isTrustedSameOriginRequest(request: NextRequest): boolean {
  const origin = request.headers.get('origin')
  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim()
  const host = forwardedHost || request.headers.get('host')?.trim()

  if (origin) {
    if (!host) return false
    try {
      const originHost = new URL(origin).host
      return originHost.toLowerCase() === host.toLowerCase()
    } catch {
      return false
    }
  }

  return request.headers.get('x-requested-with') === 'fetch'
}

export function buildContentDisposition(
  disposition: 'inline' | 'attachment',
  rawFilename: string
): string {
  const cleaned = rawFilename
    .replace(/[\r\n\u0000-\u001f\u007f"/\\]/g, '_')
    .trim()
    .slice(0, 180) || 'medical-report'

  const ascii = cleaned.replace(/[^\x20-\x7e]/g, '_')
  const encoded = encodeURIComponent(cleaned)
    .replace(/['()]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
    .replace(/\*/g, '%2A')

  return `${disposition}; filename="${ascii}"; filename*=UTF-8''${encoded}`
}
