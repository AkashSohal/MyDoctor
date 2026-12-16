import { cookies } from 'next/headers'
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'
import {
  ATTACHMENT_PATH_RE,
  MEDICAL_REPORT_BUCKET,
  MIME_TO_EXT,
  UUID_RE,
  isAllowedAttachmentMime,
  sanitizeDisplayFilename,
} from '@/lib/medical-reports'
import { buildContentDisposition } from '@/lib/medical-reports/server'

export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'private, no-store' }

export async function GET(
  request: NextRequest,
  context: { params: { id: string } }
) {
  const reportId = context.params?.id?.trim() ?? ''
  if (!UUID_RE.test(reportId)) {
    return NextResponse.json({ error: 'Invalid report identifier.' }, { status: 400, headers: NO_STORE })
  }

  try {
    const cookieStore = await cookies()
    const supabase = createClient(cookieStore)

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers: NO_STORE })
    }

    // RLS ensures only the issuing doctor or receiving patient can read this row.
    const { data: report, error: reportError } = await supabase
      .from('medical_reports')
      .select('id, doctor_id, patient_id, attachment_path, attachment_name, attachment_mime')
      .eq('id', reportId)
      .maybeSingle()

    if (reportError) {
      console.error('[medical-reports] attachment lookup failed:', reportError.message)
      return NextResponse.json({ error: 'Could not load report attachment.' }, { status: 500, headers: NO_STORE })
    }

    if (!report || !report.attachment_path) {
      return NextResponse.json({ error: 'Attachment not found.' }, { status: 404, headers: NO_STORE })
    }

    // Defense-in-depth ownership check alongside database RLS.
    let authorized = report.patient_id === user.id
    if (!authorized) {
      const { data: doctor } = await supabase
        .from('doctors')
        .select('id')
        .eq('id', report.doctor_id)
        .eq('user_id', user.id)
        .maybeSingle()
      authorized = Boolean(doctor)
    }

    if (!authorized) {
      return NextResponse.json({ error: 'Forbidden.' }, { status: 403, headers: NO_STORE })
    }

    const match = ATTACHMENT_PATH_RE.exec(report.attachment_path)
    if (!match || match[2] !== String(report.patient_id).toLowerCase()) {
      return NextResponse.json({ error: 'Attachment path is invalid.' }, { status: 404, headers: NO_STORE })
    }

    const { data: fileBlob, error: downloadError } = await supabase.storage
      .from(MEDICAL_REPORT_BUCKET)
      .download(report.attachment_path)

    if (downloadError || !fileBlob) {
      console.error('[medical-reports] attachment download failed:', downloadError?.message ?? 'missing')
      return NextResponse.json({ error: 'Attachment file is unavailable.' }, { status: 404, headers: NO_STORE })
    }

    const downloadParam = request.nextUrl.searchParams.get('download')
    const forceDownload = downloadParam === '1' || downloadParam === 'true'
    const mimeMatchesExtension =
      isAllowedAttachmentMime(report.attachment_mime) &&
      MIME_TO_EXT[report.attachment_mime] === match[4]
    const safeMime = mimeMatchesExtension
      ? report.attachment_mime
      : 'application/octet-stream'
    const disposition: 'inline' | 'attachment' =
      forceDownload || safeMime === 'application/octet-stream' ? 'attachment' : 'inline'
    const filename = sanitizeDisplayFilename(
      report.attachment_name || `medical-report.${match[4]}`,
      `medical-report.${match[4]}`
    )

    const csp =
      safeMime.startsWith('image/')
        ? "default-src 'none'; img-src 'self'; frame-ancestors 'self'; sandbox"
        : safeMime === 'application/pdf'
          ? "default-src 'none'; script-src 'none'; object-src 'self'; frame-ancestors 'self'"
          : "default-src 'none'; frame-ancestors 'none'; sandbox"

    const buffer = await fileBlob.arrayBuffer()
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': safeMime,
        'Content-Length': String(buffer.byteLength),
        'Content-Disposition': buildContentDisposition(disposition, filename),
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, no-store',
        'Content-Security-Policy': csp,
      },
    })
  } catch (error) {
    console.error(
      '[medical-reports] attachment route error:',
      error instanceof Error ? error.message : 'unknown'
    )
    return NextResponse.json({ error: 'Could not load report attachment.' }, { status: 500, headers: NO_STORE })
  }
}
