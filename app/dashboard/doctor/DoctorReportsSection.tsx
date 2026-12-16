'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import {
  AlertCircle,
  Building2,
  Calendar,
  Edit,
  Eye,
  FilePlus2,
  FileText,
  Paperclip,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar } from '@/components/ui/avatar'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { ConfirmDialog } from '@/components/admin/ConfirmDialog'
import { MedicalReportDetailModal } from '@/components/reports/MedicalReportDetailModal'
import {
  ALLOWED_ATTACHMENT_MIMES,
  ELIGIBLE_REPORT_APPOINTMENT_STATUSES,
  MAX_REPORT_ATTACHMENT_BYTES,
  REPORT_TYPES,
  REPORT_TYPE_META,
  formatCalendarDate,
  formatFileSize,
  todayIsoDate,
} from '@/lib/medical-reports'
import { formatTime } from '@/lib/utils'
import {
  createMedicalReportAction,
  deleteMedicalReportAction,
  updateMedicalReportAction,
} from './actions'
import type { Appointment, MedicalReport, MedicalReportType } from '@/lib/types'

export type DoctorDashboardAppointment = Appointment & {
  patient?: { full_name: string; phone: string; email: string; avatar_url?: string }
  hospital?: { name: string; address: string }
}

interface DoctorReportsSectionProps {
  reports: MedicalReport[]
  appointments: DoctorDashboardAppointment[]
  doctorName: string
  doctorSpecialty: string
  reportsUnavailable?: boolean
  draftRequest?: { token: number; patientId?: string; appointmentId?: string } | null
  onReportsChange: React.Dispatch<React.SetStateAction<MedicalReport[]>>
}

interface EligiblePatient {
  patientId: string
  fullName: string
  phone?: string
  email?: string
  avatarUrl?: string
  latestDate: string
  appointments: DoctorDashboardAppointment[]
}

const ALLOWED_EXT_RE = /\.(pdf|png|jpe?g|webp)$/i

function isEligibleStatus(status: string | null | undefined): boolean {
  return Boolean(
    status && (ELIGIBLE_REPORT_APPOINTMENT_STATUSES as readonly string[]).includes(status)
  )
}

function sortReportsNewest(list: MedicalReport[]): MedicalReport[] {
  return [...list].sort((a, b) => {
    const byDate = b.report_date.localeCompare(a.report_date)
    if (byDate !== 0) return byDate
    return b.created_at.localeCompare(a.created_at)
  })
}

export function DoctorReportsSection({
  reports,
  appointments,
  doctorName,
  doctorSpecialty,
  reportsUnavailable = false,
  draftRequest,
  onReportsChange,
}: DoctorReportsSectionProps) {
  const router = useRouter()
  const fileInputRef = React.useRef<HTMLInputElement | null>(null)
  const lastDraftTokenRef = React.useRef(0)

  const [searchQuery, setSearchQuery] = React.useState('')
  const [typeFilter, setTypeFilter] = React.useState<'all' | MedicalReportType>('all')

  const [formOpen, setFormOpen] = React.useState(false)
  const [editingReport, setEditingReport] = React.useState<MedicalReport | null>(null)
  const [patientId, setPatientId] = React.useState('')
  const [appointmentId, setAppointmentId] = React.useState('')
  const [title, setTitle] = React.useState('')
  const [reportType, setReportType] = React.useState<MedicalReportType>('consultation')
  const [reportDate, setReportDate] = React.useState(() => todayIsoDate())
  const [followUpDate, setFollowUpDate] = React.useState('')
  const [diagnosis, setDiagnosis] = React.useState('')
  const [summary, setSummary] = React.useState('')
  const [findings, setFindings] = React.useState('')
  const [prescription, setPrescription] = React.useState('')
  const [recommendations, setRecommendations] = React.useState('')
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null)
  const [removeExistingAttachment, setRemoveExistingAttachment] = React.useState(false)
  const [formError, setFormError] = React.useState<string | null>(null)
  const [submitting, setSubmitting] = React.useState(false)
  const [submittingStage, setSubmittingStage] = React.useState<'uploading' | 'saving' | null>(null)

  const [viewingReport, setViewingReport] = React.useState<MedicalReport | null>(null)
  const [deletingReport, setDeletingReport] = React.useState<MedicalReport | null>(null)
  const [deleting, setDeleting] = React.useState(false)

  const eligiblePatients = React.useMemo<EligiblePatient[]>(() => {
    const map = new Map<string, EligiblePatient>()
    for (const appt of appointments) {
      if (!appt.patient_id || !isEligibleStatus(appt.status)) continue
      const existing = map.get(appt.patient_id)
      const fullName = appt.patient?.full_name?.trim() || 'Patient'
      if (!existing) {
        map.set(appt.patient_id, {
          patientId: appt.patient_id,
          fullName,
          phone: appt.patient?.phone,
          email: appt.patient?.email,
          avatarUrl: appt.patient?.avatar_url,
          latestDate: appt.appointment_date,
          appointments: [appt],
        })
      } else {
        existing.appointments.push(appt)
        if (appt.appointment_date > existing.latestDate) {
          existing.latestDate = appt.appointment_date
        }
      }
    }

    const list = Array.from(map.values())
    for (const entry of list) {
      entry.appointments.sort((a, b) => {
        const byDate = b.appointment_date.localeCompare(a.appointment_date)
        if (byDate !== 0) return byDate
        return b.appointment_time.localeCompare(a.appointment_time)
      })
    }
    return list.sort((a, b) => b.latestDate.localeCompare(a.latestDate))
  }, [appointments])

  const resetFileInput = () => {
    setSelectedFile(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const openCreateModal = React.useCallback(
    (prefill?: { patientId?: string; appointmentId?: string }) => {
      if (reportsUnavailable) {
        toast.error('Apply the medical reports database migration before creating reports.')
        return
      }
      if (eligiblePatients.length === 0) {
        toast.error('Reports can be issued once you have a pending, confirmed, or completed appointment.')
        return
      }

      const matchedPatient = prefill?.patientId
        ? eligiblePatients.find((p) => p.patientId === prefill.patientId)
        : undefined
      const initialPatient = matchedPatient ?? eligiblePatients[0]
      const matchedAppt = prefill?.appointmentId
        ? initialPatient.appointments.find((a) => a.id === prefill.appointmentId)
        : undefined

      setEditingReport(null)
      setPatientId(initialPatient.patientId)
      setAppointmentId(matchedAppt?.id ?? '')
      setTitle('')
      setReportType('consultation')
      setReportDate(todayIsoDate())
      setFollowUpDate('')
      setDiagnosis('')
      setSummary('')
      setFindings('')
      setPrescription('')
      setRecommendations('')
      setRemoveExistingAttachment(false)
      setFormError(null)
      resetFileInput()
      setFormOpen(true)
    },
    [eligiblePatients, reportsUnavailable]
  )

  const openEditModal = React.useCallback((report: MedicalReport) => {
    setViewingReport(null)
    setEditingReport(report)
    setPatientId(report.patient_id)
    setAppointmentId(
      report.appointment_id &&
        (!report.appointment?.status || isEligibleStatus(report.appointment.status))
        ? report.appointment_id
        : ''
    )
    setTitle(report.title)
    setReportType(report.report_type)
    setReportDate(report.report_date || todayIsoDate())
    setFollowUpDate(report.follow_up_date || '')
    setDiagnosis(report.diagnosis || '')
    setSummary(report.summary || '')
    setFindings(report.findings || '')
    setPrescription(report.prescription || '')
    setRecommendations(report.recommendations || '')
    setRemoveExistingAttachment(false)
    setFormError(null)
    resetFileInput()
    setFormOpen(true)
  }, [])

  React.useEffect(() => {
    if (!draftRequest || draftRequest.token === lastDraftTokenRef.current) return
    lastDraftTokenRef.current = draftRequest.token
    openCreateModal({
      patientId: draftRequest.patientId,
      appointmentId: draftRequest.appointmentId,
    })
  }, [draftRequest, openCreateModal])

  React.useEffect(() => {
    if (!formOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) {
        setFormOpen(false)
      }
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [formOpen, submitting])

  const activePatientAppointments = React.useMemo(() => {
    const targetId = editingReport ? editingReport.patient_id : patientId
    const matched = eligiblePatients.find((p) => p.patientId === targetId)
    const list: Array<{ id: string; label: string }> = (matched?.appointments ?? []).map((a) => ({
      id: a.id,
      label: `${formatCalendarDate(a.appointment_date)} · ${formatTime(a.appointment_time)}${
        a.hospital?.name ? ` — ${a.hospital.name}` : ''
      } (${a.status})`,
    }))

    // Keep an older eligible linked appointment selectable during edit if outside the recent list.
    if (
      editingReport?.appointment &&
      (!editingReport.appointment.status || isEligibleStatus(editingReport.appointment.status)) &&
      !list.some((item) => item.id === editingReport.appointment?.id)
    ) {
      const linked = editingReport.appointment
      list.unshift({
        id: linked.id,
        label: `${formatCalendarDate(linked.appointment_date)}${
          linked.appointment_time ? ` · ${formatTime(linked.appointment_time)}` : ''
        }${linked.hospital?.name ? ` — ${linked.hospital.name}` : ''} (linked)`,
      })
    }

    return list
  }, [editingReport, eligiblePatients, patientId])

  const filteredReports = React.useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return reports.filter((report) => {
      if (typeFilter !== 'all' && report.report_type !== typeFilter) return false
      if (!query) return true
      const haystack = [
        report.title,
        report.diagnosis,
        report.patient?.full_name,
        report.appointment?.hospital?.name,
        REPORT_TYPE_META[report.report_type]?.label,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return haystack.includes(query)
    })
  }, [reports, searchQuery, typeFilter])

  const handlePatientSelectChange = (nextPatientId: string) => {
    setPatientId(nextPatientId)
    setAppointmentId('')
  }

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    if (file.size <= 0) {
      setFormError('The selected file is empty.')
      resetFileInput()
      return
    }
    if (file.size > MAX_REPORT_ATTACHMENT_BYTES) {
      setFormError('Attachments must be 10 MB or smaller.')
      resetFileInput()
      return
    }

    const lowerType = file.type.toLowerCase()
    const normalizedType = lowerType === 'image/jpg' ? 'image/jpeg' : lowerType
    const mimeOk = normalizedType
      ? (ALLOWED_ATTACHMENT_MIMES as readonly string[]).includes(normalizedType)
      : ALLOWED_EXT_RE.test(file.name)
    if (!mimeOk) {
      setFormError('Please select a PDF, PNG, JPG, or WebP file.')
      resetFileInput()
      return
    }

    setFormError(null)
    setSelectedFile(file)
    setRemoveExistingAttachment(false)
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (submitting) return
    setFormError(null)

    const targetPatientId = editingReport ? editingReport.patient_id : patientId
    if (!targetPatientId) {
      setFormError('Please select a patient.')
      return
    }
    if (!title.trim()) {
      setFormError('Please enter a report title.')
      return
    }
    if (!reportDate) {
      setFormError('Please select a report date.')
      return
    }
    if (!summary.trim()) {
      setFormError('Please enter a clinical summary.')
      return
    }

    setSubmitting(true)
    try {
      let uploadedAttachment: {
        attachment_path: string
        attachment_name: string
        attachment_mime: string
        attachment_size: number
      } | null = null

      if (selectedFile) {
        setSubmittingStage('uploading')
        const formData = new FormData()
        formData.append('patient_id', targetPatientId)
        formData.append('file', selectedFile)

        const response = await fetch('/api/medical-reports/upload', {
          method: 'POST',
          headers: { 'X-Requested-With': 'fetch' },
          body: formData,
        })

        let payload: {
          error?: string
          path?: string
          name?: string
          mime?: string
          size?: number
        } = {}
        try {
          payload = await response.json()
        } catch {
          payload = {}
        }

        if (!response.ok || !payload.path || !payload.name || !payload.mime || !payload.size) {
          const message = payload.error || 'Could not upload the attachment. Please try again.'
          setFormError(message)
          toast.error(message)
          return
        }

        uploadedAttachment = {
          attachment_path: payload.path,
          attachment_name: payload.name,
          attachment_mime: payload.mime,
          attachment_size: payload.size,
        }
      }

      setSubmittingStage('saving')
      const baseFields = {
        appointment_id: appointmentId || null,
        title: title.trim(),
        report_type: reportType,
        report_date: reportDate,
        follow_up_date: followUpDate || null,
        diagnosis: diagnosis.trim(),
        summary: summary.trim(),
        findings: findings.trim(),
        prescription: prescription.trim(),
        recommendations: recommendations.trim(),
      }

      const result = editingReport
        ? await updateMedicalReportAction({
            id: editingReport.id,
            ...baseFields,
            attachment_action: uploadedAttachment
              ? 'replace'
              : removeExistingAttachment
                ? 'remove'
                : 'keep',
            ...(uploadedAttachment ?? {}),
          })
        : await createMedicalReportAction({
            patient_id: targetPatientId,
            ...baseFields,
            ...(uploadedAttachment ?? {}),
          })

      if (!result.ok || !result.data) {
        const message = !result.ok
          ? result.error
          : 'Could not save the medical report. Please try again.'
        setFormError(message)
        toast.error(message)
        return
      }

      const saved = result.data
      onReportsChange((prev) =>
        sortReportsNewest(
          editingReport ? prev.map((item) => (item.id === saved.id ? saved : item)) : [saved, ...prev]
        )
      )
      toast.success(editingReport ? 'Medical report updated' : 'Medical report sent to patient')
      setFormOpen(false)
      resetFileInput()
      router.refresh()
    } catch {
      const message = 'Could not reach the server. Please check your connection and try again.'
      setFormError(message)
      toast.error(message)
    } finally {
      setSubmitting(false)
      setSubmittingStage(null)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deletingReport || deleting) return
    setDeleting(true)
    try {
      const result = await deleteMedicalReportAction({ id: deletingReport.id })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      const deletedId = deletingReport.id
      onReportsChange((prev) => prev.filter((item) => item.id !== deletedId))
      if (viewingReport?.id === deletedId) setViewingReport(null)
      setDeletingReport(null)
      toast.success('Medical report deleted')
      router.refresh()
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* Section Header */}
      <Card className="overflow-hidden border-0 shadow-card">
        <div className="h-1 bg-gradient-to-r from-sky-500 to-blue-600" />
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <h2 className="text-xl font-semibold text-secondary-900">Patient Medical Reports</h2>
            <p className="mt-1 text-sm text-secondary-500">
              Issue consultation summaries, prescriptions, lab notes, and optional PDF or image files directly to your patients.
            </p>
          </div>
          <Button
            type="button"
            onClick={() => openCreateModal()}
            disabled={reportsUnavailable || eligiblePatients.length === 0}
            className="shrink-0"
          >
            <FilePlus2 className="mr-2 h-4 w-4" />
            New Report
          </Button>
        </CardContent>
      </Card>

      {reportsUnavailable && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold">Medical reports storage is not set up yet</p>
            <p className="mt-0.5 text-amber-700">
              Run <code className="rounded bg-amber-100 px-1.5 py-0.5 text-xs">supabase/migrations/20261216000000_medical_reports.sql</code> in your Supabase SQL Editor to enable creating and viewing reports.
            </p>
          </div>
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
              placeholder="Search by patient name, title, diagnosis, or hospital..."
              className="bg-white pl-9"
              aria-label="Search medical reports"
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

      {/* Report List / Empty States */}
      {!reportsUnavailable && reports.length === 0 && eligiblePatients.length === 0 && (
        <Card>
          <CardContent className="p-8 text-center">
            <FileText className="mx-auto mb-3 h-12 w-12 text-secondary-300" />
            <h3 className="mb-1 text-lg font-medium text-secondary-900">No eligible patients yet</h3>
            <p className="mx-auto max-w-md text-sm text-secondary-500">
              You can issue medical reports once a patient has a pending, confirmed, or completed appointment with you.
            </p>
          </CardContent>
        </Card>
      )}

      {!reportsUnavailable && reports.length === 0 && eligiblePatients.length > 0 && (
        <Card>
          <CardContent className="p-8 text-center">
            <FilePlus2 className="mx-auto mb-3 h-12 w-12 text-secondary-300" />
            <h3 className="mb-1 text-lg font-medium text-secondary-900">No reports issued yet</h3>
            <p className="mx-auto mb-4 max-w-md text-sm text-secondary-500">
              Create your first patient report to share clinical notes, prescriptions, and attachments securely.
            </p>
            <Button type="button" onClick={() => openCreateModal()}>
              <FilePlus2 className="mr-2 h-4 w-4" />
              Create First Report
            </Button>
          </CardContent>
        </Card>
      )}

      {reports.length > 0 && filteredReports.length === 0 && (
        <Card>
          <CardContent className="p-8 text-center">
            <Search className="mx-auto mb-3 h-10 w-10 text-secondary-300" />
            <h3 className="mb-1 text-base font-medium text-secondary-900">No matching reports</h3>
            <p className="mb-4 text-sm text-secondary-500">
              Try adjusting your search term or report type filter.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setSearchQuery('')
                setTypeFilter('all')
              }}
            >
              Clear Filters
            </Button>
          </CardContent>
        </Card>
      )}

      {filteredReports.length > 0 && (
        <div className="space-y-4">
          {filteredReports.map((report) => {
            const typeMeta = REPORT_TYPE_META[report.report_type] ?? {
              label: 'Report',
              variant: 'outline' as const,
            }
            const patientName = report.patient?.full_name || 'Patient'
            const isPdf = report.attachment_mime === 'application/pdf'

            return (
              <Card key={report.id} className="transition-shadow hover:shadow-md">
                <CardContent className="p-5">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="flex min-w-0 flex-1 items-start gap-4">
                      <Avatar
                        src={report.patient?.avatar_url}
                        fallback={patientName}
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
                          <span className="font-medium text-secondary-800">{patientName}</span>
                          {report.appointment?.hospital?.name && (
                            <span className="inline-flex items-center gap-1 text-xs text-secondary-500">
                              <Building2 className="h-3.5 w-3.5" />
                              {report.appointment.hospital.name}
                            </span>
                          )}
                          {report.appointment?.appointment_date && (
                            <span className="text-xs text-secondary-500">
                              Visit: {formatCalendarDate(report.appointment.appointment_date)}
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
                        variant="outline"
                        size="sm"
                        onClick={() => setViewingReport(report)}
                      >
                        <Eye className="mr-1.5 h-4 w-4" />
                        View
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openEditModal(report)}
                      >
                        <Edit className="mr-1.5 h-4 w-4" />
                        Edit
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-red-600 hover:bg-red-50 hover:text-red-700"
                        onClick={() => setDeletingReport(report)}
                        aria-label={`Delete report ${report.title}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-3 sm:p-6">
          <div
            className="fixed inset-0 bg-secondary-900/55 backdrop-blur-sm"
            onClick={() => {
              if (!submitting) setFormOpen(false)
            }}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="report-form-modal-title"
            className="relative z-10 my-4 w-full max-w-2xl overflow-hidden rounded-2xl border border-secondary-200 bg-white shadow-2xl"
          >
            <div className="h-1.5 bg-gradient-to-r from-sky-500 to-primary-600" />
            <div className="flex items-center justify-between border-b border-secondary-200 px-5 py-4 sm:px-6">
              <div>
                <h2 id="report-form-modal-title" className="text-lg font-bold text-secondary-900">
                  {editingReport ? 'Edit Medical Report' : 'Give Medical Report'}
                </h2>
                <p className="text-xs text-secondary-500">
                  Shared privately with the selected patient in their dashboard.
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setFormOpen(false)}
                disabled={submitting}
                aria-label="Close form"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>

            <form onSubmit={handleSubmit} className="max-h-[78vh] space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
              {formError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Patient */}
              {editingReport ? (
                <div>
                  <Label>Patient</Label>
                  <div className="mt-1.5 flex items-center gap-3 rounded-xl border border-secondary-200 bg-secondary-50 px-3 py-2.5">
                    <Avatar
                      src={editingReport.patient?.avatar_url}
                      fallback={editingReport.patient?.full_name || 'Patient'}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-secondary-900">
                        {editingReport.patient?.full_name || 'Patient'}
                      </p>
                      <p className="text-xs text-secondary-500">
                        Recipient cannot be changed after a report is issued.
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div>
                  <Label htmlFor="report-patient">
                    Patient <span className="text-red-500">*</span>
                  </Label>
                  <Select
                    id="report-patient"
                    value={patientId}
                    onChange={(e) => handlePatientSelectChange(e.target.value)}
                    disabled={submitting}
                    className="mt-1.5"
                    required
                  >
                    {eligiblePatients.map((patient) => (
                      <option key={patient.patientId} value={patient.patientId}>
                        {patient.fullName}
                        {patient.phone ? ` (${patient.phone})` : ''}
                      </option>
                    ))}
                  </Select>
                </div>
              )}

              {/* Linked Appointment */}
              <div>
                <Label htmlFor="report-appointment">Linked Appointment (optional)</Label>
                <Select
                  id="report-appointment"
                  value={appointmentId}
                  onChange={(e) => setAppointmentId(e.target.value)}
                  disabled={submitting}
                  className="mt-1.5"
                >
                  <option value="">Not linked to a specific visit</option>
                  {activePatientAppointments.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </Select>
              </div>

              {/* Title */}
              <div>
                <Label htmlFor="report-title">
                  Report Title <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="report-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Cardiology Follow-up Summary or CBC Lab Review"
                  maxLength={200}
                  disabled={submitting}
                  className="mt-1.5"
                  required
                />
              </div>

              {/* Type & Dates */}
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <Label htmlFor="report-type">Report Type</Label>
                  <Select
                    id="report-type"
                    value={reportType}
                    onChange={(e) => setReportType(e.target.value as MedicalReportType)}
                    disabled={submitting}
                    className="mt-1.5"
                  >
                    {REPORT_TYPES.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label htmlFor="report-date">
                    Report Date <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="report-date"
                    type="date"
                    value={reportDate}
                    onChange={(e) => setReportDate(e.target.value)}
                    disabled={submitting}
                    className="mt-1.5"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="report-follow-up">Follow-up Date</Label>
                  <Input
                    id="report-follow-up"
                    type="date"
                    value={followUpDate}
                    onChange={(e) => setFollowUpDate(e.target.value)}
                    disabled={submitting}
                    className="mt-1.5"
                  />
                </div>
              </div>

              {/* Diagnosis */}
              <div>
                <Label htmlFor="report-diagnosis">Diagnosis / Impression</Label>
                <Input
                  id="report-diagnosis"
                  value={diagnosis}
                  onChange={(e) => setDiagnosis(e.target.value)}
                  placeholder="Brief primary diagnosis or clinical impression"
                  maxLength={300}
                  disabled={submitting}
                  className="mt-1.5"
                />
              </div>

              {/* Clinical Summary */}
              <div>
                <Label htmlFor="report-summary">
                  Clinical Summary <span className="text-red-500">*</span>
                </Label>
                <Textarea
                  id="report-summary"
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Summarize the consultation, assessment, and key takeaways for the patient..."
                  rows={4}
                  maxLength={4000}
                  disabled={submitting}
                  className="mt-1.5 resize-y"
                  required
                />
              </div>

              {/* Findings & Observations */}
              <div>
                <Label htmlFor="report-findings">Findings &amp; Observations</Label>
                <Textarea
                  id="report-findings"
                  value={findings}
                  onChange={(e) => setFindings(e.target.value)}
                  placeholder="Vitals, exam notes, or key lab/scan findings..."
                  rows={3}
                  maxLength={4000}
                  disabled={submitting}
                  className="mt-1.5 resize-y"
                />
              </div>

              {/* Prescription & Recommendations */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="report-prescription">Prescription / Medications</Label>
                  <Textarea
                    id="report-prescription"
                    value={prescription}
                    onChange={(e) => setPrescription(e.target.value)}
                    placeholder="Medicine name, dosage, timing, and duration..."
                    rows={3}
                    maxLength={4000}
                    disabled={submitting}
                    className="mt-1.5 resize-y"
                  />
                </div>
                <div>
                  <Label htmlFor="report-recommendations">Recommendations &amp; Advice</Label>
                  <Textarea
                    id="report-recommendations"
                    value={recommendations}
                    onChange={(e) => setRecommendations(e.target.value)}
                    placeholder="Lifestyle guidance, precautions, next tests..."
                    rows={3}
                    maxLength={4000}
                    disabled={submitting}
                    className="mt-1.5 resize-y"
                  />
                </div>
              </div>

              {/* Attachment Picker */}
              <div>
                <Label>Attachment (optional)</Label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/pdf,image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={handleFileChange}
                  disabled={submitting}
                />

                {selectedFile ? (
                  <div className="mt-1.5 flex items-center justify-between gap-3 rounded-xl border border-primary-200 bg-primary-50/50 px-3.5 py-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Paperclip className="h-4 w-4 shrink-0 text-primary-600" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-secondary-900">
                          {selectedFile.name}
                        </p>
                        <p className="text-xs text-secondary-500">
                          {formatFileSize(selectedFile.size)} · Will upload when you save
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={resetFileInput}
                      disabled={submitting}
                    >
                      Remove
                    </Button>
                  </div>
                ) : editingReport?.has_attachment && !removeExistingAttachment ? (
                  <div className="mt-1.5 flex flex-col gap-2 rounded-xl border border-secondary-200 bg-secondary-50 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Paperclip className="h-4 w-4 shrink-0 text-secondary-600" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-secondary-900">
                          {editingReport.attachment_name || 'Attached file'}
                        </p>
                        {editingReport.attachment_size && (
                          <p className="text-xs text-secondary-500">
                            {formatFileSize(editingReport.attachment_size)}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={submitting}
                      >
                        Replace
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-red-600 hover:bg-red-50"
                        onClick={() => setRemoveExistingAttachment(true)}
                        disabled={submitting}
                      >
                        Remove
                      </Button>
                    </div>
                  </div>
                ) : editingReport?.has_attachment && removeExistingAttachment ? (
                  <div className="mt-1.5 flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs text-amber-800">
                      The current attachment will be removed when you save.
                    </p>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setRemoveExistingAttachment(false)}
                        disabled={submitting}
                      >
                        Keep Existing
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={submitting}
                      >
                        Choose New
                      </Button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={submitting}
                    className="mt-1.5 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-secondary-300 bg-secondary-50/60 px-4 py-4 text-sm text-secondary-600 transition-colors hover:border-primary-400 hover:bg-primary-50/40 hover:text-primary-700 disabled:opacity-50"
                  >
                    <Upload className="h-4 w-4" />
                    Attach PDF, PNG, JPG, or WebP (max 10 MB)
                  </button>
                )}
              </div>

              <div className="flex justify-end gap-2 border-t border-secondary-200 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setFormOpen(false)}
                  disabled={submitting}
                >
                  Cancel
                </Button>
                <Button type="submit" loading={submitting}>
                  {submittingStage === 'uploading'
                    ? 'Uploading file...'
                    : submittingStage === 'saving'
                      ? 'Saving report...'
                      : editingReport
                        ? 'Save Changes'
                        : 'Send Report to Patient'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Detail Modal */}
      <MedicalReportDetailModal
        report={viewingReport}
        onClose={() => setViewingReport(null)}
        fallbackDoctor={{ full_name: doctorName, specialty: doctorSpecialty }}
        onEdit={openEditModal}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deletingReport)}
        title="Delete medical report?"
        description={
          deletingReport
            ? `“${deletingReport.title}” and any attached file will be permanently removed for both you and the patient.`
            : undefined
        }
        confirmLabel="Delete Report"
        variant="destructive"
        loading={deleting}
        onCancel={() => {
          if (!deleting) setDeletingReport(null)
        }}
        onConfirm={handleConfirmDelete}
      />
    </div>
  )
}
