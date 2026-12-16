'use client'

import * as React from 'react'
import {
  Building2,
  Calendar,
  Download,
  Edit,
  Eye,
  EyeOff,
  FileDown,
  FileText,
  Image as ImageIcon,
  Printer,
  ShieldCheck,
  Stethoscope,
  User as UserIcon,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  REPORT_TYPE_META,
  buildPlainTextReport,
  formatCalendarDate,
  formatFileSize,
} from '@/lib/medical-reports'
import { formatDoctorName } from '@/lib/utils/doctor'
import { formatTime } from '@/lib/utils'
import type { MedicalReport } from '@/lib/types'

interface MedicalReportDetailModalProps {
  report: MedicalReport | null
  onClose: () => void
  fallbackDoctor?: { full_name?: string | null; specialty?: string | null }
  fallbackPatientName?: string | null
  onEdit?: (report: MedicalReport) => void
}

function toSafeFilenameSlug(value: string): string {
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return slug || 'medical-report'
}

export function MedicalReportDetailModal({
  report,
  onClose,
  fallbackDoctor,
  fallbackPatientName,
  onEdit,
}: MedicalReportDetailModalProps) {
  const [showPdfPreview, setShowPdfPreview] = React.useState(false)
  const [imageError, setImageError] = React.useState(false)

  React.useEffect(() => {
    setShowPdfPreview(false)
    setImageError(false)
  }, [report?.id])

  React.useEffect(() => {
    if (!report) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [report, onClose])

  if (!report) return null

  const typeMeta = REPORT_TYPE_META[report.report_type] ?? {
    label: 'Report',
    variant: 'outline' as const,
  }
  const rawDoctorName = report.doctor?.full_name || fallbackDoctor?.full_name || null
  const doctorName = rawDoctorName ? formatDoctorName(rawDoctorName) : 'Consulting Doctor'
  const doctorSpecialty =
    report.doctor?.specialization?.name || fallbackDoctor?.specialty || null
  const patientName = report.patient?.full_name || fallbackPatientName || 'Patient'

  const encodedId = encodeURIComponent(report.id)
  const previewUrl = `/api/medical-reports/${encodedId}/attachment`
  const downloadUrl = `/api/medical-reports/${encodedId}/attachment?download=1`
  const isImage = Boolean(report.attachment_mime?.startsWith('image/'))
  const isPdf = report.attachment_mime === 'application/pdf'

  const handleDownloadText = () => {
    const content = buildPlainTextReport(report, {
      doctorName,
      doctorSpecialty: doctorSpecialty ?? undefined,
      patientName,
    })
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${toSafeFilenameSlug(report.title)}-${report.report_date || 'report'}.txt`
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const sections: Array<{ title: string; content: string; highlighted?: boolean }> = [
    { title: 'Diagnosis / Impression', content: report.diagnosis, highlighted: true },
    { title: 'Clinical Summary', content: report.summary },
    { title: 'Findings & Observations', content: report.findings },
    { title: 'Prescription / Medications', content: report.prescription },
    { title: 'Recommendations & Advice', content: report.recommendations },
  ].filter((section) => section.content.trim().length > 0)

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-3 sm:p-6 print:static print:block print:overflow-visible print:bg-white print:p-0">
      <div
        className="fixed inset-0 bg-secondary-900/55 backdrop-blur-sm print:hidden"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="medical-report-modal-title"
        className="relative z-10 my-4 w-full max-w-3xl overflow-hidden rounded-2xl border border-secondary-200 bg-white shadow-2xl print:my-0 print:max-w-none print:rounded-none print:border-0 print:shadow-none"
      >
        <div className="h-1.5 bg-gradient-to-r from-primary-600 via-sky-500 to-teal-500 print:hidden" />

        {/* Header */}
        <div className="flex flex-col gap-4 border-b border-secondary-200 bg-secondary-50/70 px-5 py-5 sm:flex-row sm:items-start sm:justify-between sm:px-6 print:bg-white">
          <div className="min-w-0 flex-1">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <Badge variant={typeMeta.variant}>{typeMeta.label}</Badge>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-secondary-500">
                <Calendar className="h-3.5 w-3.5" />
                Issued {formatCalendarDate(report.report_date)}
              </span>
              {report.follow_up_date && (
                <Badge variant="info" size="sm">
                  Follow-up: {formatCalendarDate(report.follow_up_date)}
                </Badge>
              )}
            </div>
            <h2
              id="medical-report-modal-title"
              className="text-xl font-bold text-secondary-900 sm:text-2xl"
            >
              {report.title}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            {onEdit && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onEdit(report)}
              >
                <Edit className="mr-1.5 h-4 w-4" />
                Edit
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDownloadText}
            >
              <FileDown className="mr-1.5 h-4 w-4" />
              Download Copy
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => window.print()}
            >
              <Printer className="mr-1.5 h-4 w-4" />
              Print
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onClose}
              aria-label="Close report"
            >
              <X className="h-5 w-5" />
            </Button>
          </div>
        </div>

        {/* Body */}
        <div className="max-h-[75vh] space-y-6 overflow-y-auto px-5 py-6 sm:px-6 print:max-h-none print:overflow-visible">
          {/* Doctor / Patient / Visit Metadata */}
          <div className="grid gap-3 rounded-xl border border-secondary-200 bg-secondary-50/50 p-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="flex items-start gap-2.5">
              <Stethoscope className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" />
              <div className="min-w-0">
                <p className="text-xs font-medium uppercase tracking-wide text-secondary-500">
                  Doctor
                </p>
                <p className="truncate font-semibold text-secondary-900">{doctorName}</p>
                {doctorSpecialty && (
                  <p className="truncate text-xs text-secondary-500">{doctorSpecialty}</p>
                )}
                {report.doctor?.medical_registration_number && (
                  <p className="truncate text-xs text-secondary-500">
                    Reg. {report.doctor.medical_registration_number}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <UserIcon className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" />
              <div className="min-w-0">
                <p className="text-xs font-medium uppercase tracking-wide text-secondary-500">
                  Patient
                </p>
                <p className="truncate font-semibold text-secondary-900">{patientName}</p>
                {report.patient?.phone && (
                  <p className="truncate text-xs text-secondary-500">{report.patient.phone}</p>
                )}
              </div>
            </div>

            {report.appointment && (
              <div className="flex items-start gap-2.5 sm:col-span-2 lg:col-span-1">
                <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" />
                <div className="min-w-0">
                  <p className="text-xs font-medium uppercase tracking-wide text-secondary-500">
                    Linked Visit
                  </p>
                  <p className="truncate font-semibold text-secondary-900">
                    {formatCalendarDate(report.appointment.appointment_date)}
                    {report.appointment.appointment_time
                      ? ` · ${formatTime(report.appointment.appointment_time)}`
                      : ''}
                  </p>
                  {report.appointment.hospital?.name && (
                    <p className="truncate text-xs text-secondary-500">
                      {report.appointment.hospital.name}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Clinical Sections */}
          <div className="space-y-4">
            {sections.map((section) => (
              <section
                key={section.title}
                className={
                  section.highlighted
                    ? 'rounded-xl border border-primary-100 bg-primary-50/50 p-4'
                    : 'rounded-xl border border-secondary-200 bg-white p-4'
                }
              >
                <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-secondary-500">
                  {section.title}
                </h3>
                <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-secondary-800">
                  {section.content}
                </p>
              </section>
            ))}
          </div>

          {/* Attachment */}
          {report.has_attachment && (
            <section className="rounded-xl border border-secondary-200 bg-secondary-50/40 p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
                    {isImage ? (
                      <ImageIcon className="h-5 w-5" />
                    ) : (
                      <FileText className="h-5 w-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium uppercase tracking-wide text-secondary-500">
                      Attached Document
                    </p>
                    <p className="truncate text-sm font-semibold text-secondary-900">
                      {report.attachment_name || 'Medical report attachment'}
                    </p>
                    <p className="text-xs text-secondary-500">
                      {isPdf ? 'PDF document' : isImage ? 'Image file' : 'File'}
                      {report.attachment_size ? ` · ${formatFileSize(report.attachment_size)}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 print:hidden">
                  {isPdf && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setShowPdfPreview((prev) => !prev)}
                    >
                      {showPdfPreview ? (
                        <>
                          <EyeOff className="mr-1.5 h-4 w-4" />
                          Hide Preview
                        </>
                      ) : (
                        <>
                          <Eye className="mr-1.5 h-4 w-4" />
                          Preview PDF
                        </>
                      )}
                    </Button>
                  )}
                  <a
                    href={downloadUrl}
                    download={report.attachment_name || undefined}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-primary-600 px-3.5 text-sm font-medium text-white transition-colors hover:bg-primary-700"
                  >
                    <Download className="h-4 w-4" />
                    Download
                  </a>
                </div>
              </div>

              {isImage && !imageError && (
                <div className="mt-4 overflow-hidden rounded-xl border border-secondary-200 bg-white p-2">
                  {/* Authenticated private API route; next/image cannot proxy user session cookies. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewUrl}
                    alt={report.attachment_name || 'Attached report image'}
                    className="mx-auto max-h-96 w-auto rounded-lg object-contain"
                    onError={() => setImageError(true)}
                  />
                </div>
              )}

              {isImage && imageError && (
                <p className="mt-3 text-xs text-secondary-500">
                  Inline preview is unavailable. Use Download to view this image.
                </p>
              )}

              {isPdf && showPdfPreview && (
                <div className="mt-4 space-y-2 print:hidden">
                  <iframe
                    title={report.attachment_name || 'PDF report attachment'}
                    src={previewUrl}
                    className="h-96 w-full rounded-xl border border-secondary-200 bg-white"
                  />
                  <p className="text-xs text-secondary-500">
                    If the inline preview does not display in your browser, use Download to view the PDF.
                  </p>
                </div>
              )}
            </section>
          )}

          {/* Footer Disclaimer */}
          <div className="flex flex-col gap-2 border-t border-secondary-200 pt-4 text-xs text-secondary-500 sm:flex-row sm:items-center sm:justify-between">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-teal-600" />
              Issued directly by the consulting doctor for the patient&apos;s records.
            </span>
            {report.updated_at && report.updated_at !== report.created_at && (
              <span>Last updated {formatCalendarDate(report.updated_at)}</span>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
