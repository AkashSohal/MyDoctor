'use client'

import * as React from 'react'
import Link from 'next/link'
import {
  AlertCircle,
  Building2,
  Calendar,
  Download,
  Eye,
  FileText,
  Filter,
  Paperclip,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar } from '@/components/ui/avatar'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { MedicalReportDetailModal } from '@/components/reports/MedicalReportDetailModal'
import {
  REPORT_TYPES,
  REPORT_TYPE_META,
  formatCalendarDate,
  formatFileSize,
} from '@/lib/medical-reports'
import { formatDoctorName } from '@/lib/utils/doctor'
import type { MedicalReport, MedicalReportType } from '@/lib/types'

interface PatientReportsSectionProps {
  reports: MedicalReport[]
  patientName?: string
  reportsUnavailable?: boolean
  appointmentFilterId?: string | null
  onClearAppointmentFilter?: () => void
}

export function PatientReportsSection({
  reports,
  patientName,
  reportsUnavailable = false,
  appointmentFilterId,
  onClearAppointmentFilter,
}: PatientReportsSectionProps) {
  const [searchQuery, setSearchQuery] = React.useState('')
  const [typeFilter, setTypeFilter] = React.useState<'all' | MedicalReportType>('all')
  const [viewingReport, setViewingReport] = React.useState<MedicalReport | null>(null)

  const appointmentFilteredSample = React.useMemo(() => {
    if (!appointmentFilterId) return null
    return reports.find((report) => report.appointment_id === appointmentFilterId) ?? null
  }, [appointmentFilterId, reports])

  const filteredReports = React.useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return reports.filter((report) => {
      if (appointmentFilterId && report.appointment_id !== appointmentFilterId) return false
      if (typeFilter !== 'all' && report.report_type !== typeFilter) return false
      if (!query) return true
      const haystack = [
        report.title,
        report.diagnosis,
        report.doctor?.full_name,
        report.doctor?.specialization?.name,
        report.appointment?.hospital?.name,
        REPORT_TYPE_META[report.report_type]?.label,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return haystack.includes(query)
    })
  }, [appointmentFilterId, reports, searchQuery, typeFilter])

  const hasActiveFilters = Boolean(
    appointmentFilterId || searchQuery.trim() || typeFilter !== 'all'
  )

  return (
    <div className="space-y-5">
      {/* Section Header */}
      <Card className="overflow-hidden border-0 shadow-card">
        <div className="h-1 bg-gradient-to-r from-sky-500 to-blue-600" />
        <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <h2 className="text-xl font-semibold text-secondary-900">My Medical Reports</h2>
            <p className="mt-1 text-sm text-secondary-500">
              View, print, and download consultation reports, prescriptions, and files shared by your doctors.
            </p>
          </div>
          <div className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-medium text-teal-800">
            <ShieldCheck className="h-4 w-4 text-teal-600" />
            Only visible to you and your doctor
          </div>
        </CardContent>
      </Card>

      {reportsUnavailable && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold">Medical reports are not available yet</p>
            <p className="mt-0.5 text-amber-700">
              Run <code className="rounded bg-amber-100 px-1.5 py-0.5 text-xs">supabase/migrations/20261216000000_medical_reports.sql</code> in Supabase SQL Editor to enable reports storage.
            </p>
          </div>
        </div>
      )}

      {appointmentFilterId && (
        <div className="flex flex-col gap-2 rounded-xl border border-primary-200 bg-primary-50 px-4 py-3 text-sm text-primary-800 sm:flex-row sm:items-center sm:justify-between">
          <span className="inline-flex items-center gap-2">
            <Filter className="h-4 w-4 text-primary-600" />
            Showing reports linked to{' '}
            <strong>
              {appointmentFilteredSample?.appointment?.appointment_date
                ? `visit on ${formatCalendarDate(appointmentFilteredSample.appointment.appointment_date)}`
                : 'the selected appointment'}
            </strong>
            {appointmentFilteredSample?.doctor?.full_name
              ? ` with ${formatDoctorName(appointmentFilteredSample.doctor.full_name)}`
              : ''}
            .
          </span>
          {onClearAppointmentFilter && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClearAppointmentFilter}
              className="self-start bg-white sm:self-auto"
            >
              <X className="mr-1 h-3.5 w-3.5" />
              Show All Reports
            </Button>
          )}
        </div>
      )}

      {/* Search & Filter */}
      {reports.length > 0 && (
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-secondary-400" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by report title, doctor, diagnosis, or hospital..."
              className="bg-white pl-9"
              aria-label="Search my medical reports"
            />
          </div>
          <div className="w-full sm:w-52">
            <Select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | MedicalReportType)}
              aria-label="Filter by report type"
            >
              <option value="all">All report types</option>
              {REPORT_TYPES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </Select>
          </div>
        </div>
      )}

      {/* Empty States */}
      {!reportsUnavailable && reports.length === 0 && (
        <Card>
          <CardContent className="p-8 text-center">
            <FileText className="mx-auto mb-3 h-12 w-12 text-secondary-300" />
            <h3 className="mb-1 text-lg font-medium text-secondary-900">No medical reports yet</h3>
            <p className="mx-auto mb-4 max-w-md text-sm text-secondary-500">
              When a doctor sends you a consultation summary, prescription, or test report, it will appear here.
            </p>
            <Link href="/doctors">
              <Button>Find Doctors</Button>
            </Link>
          </CardContent>
        </Card>
      )}

      {reports.length > 0 && filteredReports.length === 0 && (
        <Card>
          <CardContent className="p-8 text-center">
            <Search className="mx-auto mb-3 h-10 w-10 text-secondary-300" />
            <h3 className="mb-1 text-base font-medium text-secondary-900">No matching reports</h3>
            <p className="mb-4 text-sm text-secondary-500">
              No reports matched your current search or filter.
            </p>
            {hasActiveFilters && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearchQuery('')
                  setTypeFilter('all')
                  onClearAppointmentFilter?.()
                }}
              >
                Clear Filters
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {/* Report Cards */}
      {filteredReports.length > 0 && (
        <div className="space-y-4">
          {filteredReports.map((report) => {
            const typeMeta = REPORT_TYPE_META[report.report_type] ?? {
              label: 'Report',
              variant: 'outline' as const,
            }
            const doctorName = formatDoctorName(report.doctor?.full_name)
            const specialty = report.doctor?.specialization?.name || 'Specialist'
            const isPdf = report.attachment_mime === 'application/pdf'
            const downloadUrl = `/api/medical-reports/${encodeURIComponent(report.id)}/attachment?download=1`

            return (
              <Card key={report.id} className="transition-shadow hover:shadow-md">
                <CardContent className="p-5">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="flex min-w-0 flex-1 items-start gap-4">
                      <Avatar
                        src={report.doctor?.photo_url}
                        fallback={report.doctor?.full_name || 'Doctor'}
                        size="lg"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="mb-1.5 flex flex-wrap items-center gap-2">
                          <Badge variant={typeMeta.variant} size="sm">
                            {typeMeta.label}
                          </Badge>
                          <span className="inline-flex items-center gap-1 text-xs text-secondary-500">
                            <Calendar className="h-3.5 w-3.5" />
                            {formatCalendarDate(report.report_date)}
                          </span>
                          {report.follow_up_date && (
                            <Badge variant="info" size="sm">
                              Follow-up {formatCalendarDate(report.follow_up_date)}
                            </Badge>
                          )}
                          {report.has_attachment && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-secondary-100 px-2 py-0.5 text-xs font-medium text-secondary-700">
                              <Paperclip className="h-3 w-3" />
                              {isPdf ? 'PDF' : 'Image'}
                              {report.attachment_size
                                ? ` · ${formatFileSize(report.attachment_size)}`
                                : ''}
                            </span>
                          )}
                        </div>

                        <h3 className="text-base font-semibold text-secondary-900">
                          {report.title}
                        </h3>

                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-secondary-600">
                          <span className="font-medium text-secondary-800">{doctorName}</span>
                          <span className="text-xs text-secondary-500">{specialty}</span>
                          {report.appointment?.hospital?.name && (
                            <span className="inline-flex items-center gap-1 text-xs text-secondary-500">
                              <Building2 className="h-3.5 w-3.5" />
                              {report.appointment.hospital.name}
                            </span>
                          )}
                        </div>

                        {report.diagnosis && (
                          <p className="mt-2 text-sm text-secondary-700">
                            <span className="font-medium text-secondary-900">Diagnosis:</span>{' '}
                            {report.diagnosis}
                          </p>
                        )}
                        <p className="mt-1 line-clamp-2 text-sm text-secondary-500">
                          {report.summary}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => setViewingReport(report)}
                      >
                        <Eye className="mr-1.5 h-4 w-4" />
                        View Report
                      </Button>
                      {report.has_attachment && (
                        <a
                          href={downloadUrl}
                          download={report.attachment_name || undefined}
                          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-secondary-300 bg-white px-3 text-sm font-medium text-secondary-700 transition-colors hover:bg-secondary-50"
                        >
                          <Download className="h-4 w-4" />
                          Download
                        </a>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      <MedicalReportDetailModal
        report={viewingReport}
        onClose={() => setViewingReport(null)}
        fallbackPatientName={patientName}
      />
    </div>
  )
}
