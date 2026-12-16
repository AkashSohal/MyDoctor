'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import { formatDate, formatTime } from '@/lib/utils'
import {
  formatDoctorName,
  formatExperienceYears,
  getSpecializationName,
} from '@/lib/utils/doctor'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar } from '@/components/ui/avatar'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import { RatingStars } from '@/components/common/RatingStars'
import { ConfirmDialog } from '@/components/admin/ConfirmDialog'
import { HospitalAffiliationsSection } from './HospitalAffiliationsSection'
import { DoctorProfileEditor } from './DoctorProfileEditor'
import { DoctorReportsSection } from './DoctorReportsSection'
import { ELIGIBLE_REPORT_APPOINTMENT_STATUSES } from '@/lib/medical-reports'
import {
  Calendar, Clock, Stethoscope, Star, Building2,
  CheckCircle, Clock as ClockIcon,
  Plus, Edit, Trash2, FileText, FilePlus2
} from 'lucide-react'
import { Doctor, Appointment, Availability, Hospital, MedicalReport } from '@/lib/types'
import type { HospitalAffiliation } from '@/lib/hospitals'

interface DoctorDashboardClientProps {
  doctor: Doctor
  appointments: (Appointment & { patient?: { full_name: string; phone: string; email: string; avatar_url?: string }; hospital?: { name: string; address: string } })[]
  availability: (Availability & { hospital?: Hospital })[]
  hospitals: Hospital[]
  affiliations: HospitalAffiliation[]
  specialties: { id: string; name: string }[]
  profile: { full_name?: string | null; phone?: string | null; email?: string | null }
  userId: string
  medicalReports?: MedicalReport[]
  reportsUnavailable?: boolean
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export function DoctorDashboardClient({
  doctor,
  appointments,
  availability,
  hospitals,
  affiliations,
  specialties,
  profile,
  userId,
  medicalReports = [],
  reportsUnavailable = false
}: DoctorDashboardClientProps) {
  const router = useRouter()
  const supabase = React.useMemo(() => createClient(), [])
  const [activeTab, setActiveTab] = React.useState('overview')
  const [profileEditRequest, setProfileEditRequest] = React.useState(0)
  const [reportDraftRequest, setReportDraftRequest] = React.useState<{
    token: number
    patientId?: string
    appointmentId?: string
  } | null>(null)
  const [showAvailabilityModal, setShowAvailabilityModal] = React.useState(false)
  const [editingAvailability, setEditingAvailability] = React.useState<Availability | null>(null)
  const [deleteAvailId, setDeleteAvailId] = React.useState<string | null>(null)
  const [updatingId, setUpdatingId] = React.useState<string | null>(null)

  // Availability modal state
  const [availDay, setAvailDay] = React.useState('1')
  const [availStartTime, setAvailStartTime] = React.useState('09:00')
  const [availEndTime, setAvailEndTime] = React.useState('13:00')
  const [availHospitalId, setAvailHospitalId] = React.useState('')

  // Local state for appointments, availability, and reports
  const [localAppointments, setLocalAppointments] = React.useState(appointments)
  const [localAvailability, setLocalAvailability] = React.useState(availability)
  const [localReports, setLocalReports] = React.useState<MedicalReport[]>(medicalReports)

  // Availability can only be scheduled at facilities the doctor is affiliated with.
  const affiliatedHospitals = React.useMemo(
    () => affiliations.map((affiliation) => affiliation.hospital),
    [affiliations]
  )

  React.useEffect(() => {
    setLocalAppointments(appointments)
    setLocalAvailability(availability)
  }, [appointments, availability])

  React.useEffect(() => {
    setLocalReports(medicalReports)
  }, [medicalReports])

  const openNewReport = (prefill?: { patientId?: string; appointmentId?: string }) => {
    setActiveTab('reports')
    setReportDraftRequest((prev) => ({
      token: (prev?.token ?? 0) + 1,
      patientId: prefill?.patientId,
      appointmentId: prefill?.appointmentId,
    }))
  }

  React.useEffect(() => {
    if (editingAvailability) {
      setAvailDay(editingAvailability.day_of_week.toString())
      setAvailStartTime(editingAvailability.start_time)
      setAvailEndTime(editingAvailability.end_time)
      setAvailHospitalId(editingAvailability.hospital_id)
    } else {
      setAvailDay('1')
      setAvailStartTime('09:00')
      setAvailEndTime('13:00')
      setAvailHospitalId(affiliatedHospitals[0]?.id || '')
    }
  }, [editingAvailability, affiliatedHospitals])

  const handleAppointmentAction = async (appointmentId: string, status: Appointment['status']) => {
    setUpdatingId(appointmentId)
    const { error } = await supabase
      .from('appointments')
      .update({ status })
      .eq('id', appointmentId)
    if (error) {
      toast.error('Could not update appointment status. Please try again.')
    } else {
      setLocalAppointments(prev => prev.map(a => a.id === appointmentId ? { ...a, status } : a))
      toast.success(`Appointment marked as ${status}.`)
    }
    setUpdatingId(null)
  }

  const handleSaveAvailability = async () => {
    if (!availHospitalId) {
      toast.error('Please select an affiliated hospital first.')
      return
    }
    if (!availStartTime || !availEndTime || availEndTime <= availStartTime) {
      toast.error('End time must be later than start time.')
      return
    }
    setUpdatingId('availability')
    const fullHospital = hospitals.find(h => h.id === availHospitalId)
    const affiliatedHospital = affiliatedHospitals.find(h => h.id === availHospitalId)
    const matchedHospital: Hospital | undefined =
      fullHospital ??
      (affiliatedHospital
        ? {
            id: affiliatedHospital.id,
            name: affiliatedHospital.name,
            address: affiliatedHospital.address,
            latitude: affiliatedHospital.latitude ?? undefined,
            longitude: affiliatedHospital.longitude ?? undefined,
            phone: affiliatedHospital.phone ?? undefined,
            website: affiliatedHospital.website ?? undefined,
            email: affiliatedHospital.email ?? undefined,
            image_url: affiliatedHospital.image_url ?? undefined,
            facilities: affiliatedHospital.facilities ?? undefined,
            is_active: affiliatedHospital.is_active ?? undefined,
            city: affiliatedHospital.city ?? undefined,
            state: affiliatedHospital.state ?? undefined,
            pin_code: affiliatedHospital.pin_code ?? undefined,
            hospital_type: affiliatedHospital.hospital_type ?? undefined,
            verification_status: affiliatedHospital.verification_status ?? undefined,
            added_by: affiliatedHospital.added_by ?? null,
            created_at: affiliatedHospital.created_at ?? '',
          }
        : undefined)

    if (editingAvailability) {
      const { error } = await supabase
        .from('availability')
        .update({
          day_of_week: parseInt(availDay, 10),
          start_time: availStartTime,
          end_time: availEndTime,
          hospital_id: availHospitalId,
        })
        .eq('id', editingAvailability.id)
      if (error) {
        toast.error('Could not update schedule. Please try again.')
        setUpdatingId(null)
        return
      }
      setLocalAvailability(prev => prev.map(a =>
        a.id === editingAvailability.id
          ? { ...a, day_of_week: parseInt(availDay, 10), start_time: availStartTime, end_time: availEndTime, hospital_id: availHospitalId, hospital: matchedHospital }
          : a
      ))
      toast.success('Schedule updated.')
    } else {
      const { data, error } = await supabase
        .from('availability')
        .insert({
          doctor_id: doctor.id,
          day_of_week: parseInt(availDay, 10),
          start_time: availStartTime,
          end_time: availEndTime,
          hospital_id: availHospitalId,
          is_active: true,
        })
        .select()
        .single()
      if (error || !data) {
        toast.error('Could not add schedule. Please try again.')
        setUpdatingId(null)
        return
      }
      setLocalAvailability(prev => [...prev, { ...data, hospital: matchedHospital }])
      toast.success('Schedule added.')
    }
    setShowAvailabilityModal(false)
    setEditingAvailability(null)
    setUpdatingId(null)
  }

  const handleConfirmDeleteAvailability = async () => {
    if (!deleteAvailId) return
    const id = deleteAvailId
    setUpdatingId(id)
    const { error } = await supabase.from('availability').delete().eq('id', id)
    if (error) {
      toast.error('Could not delete schedule. Please try again.')
    } else {
      setLocalAvailability(prev => prev.filter(a => a.id !== id))
      toast.success('Schedule deleted.')
    }
    setUpdatingId(null)
    setDeleteAvailId(null)
  }

  const getStatusBadge = (status: string) => {
    const badges: Record<string, React.ReactNode> = {
      pending: <Badge variant="warning">Pending</Badge>,
      confirmed: <Badge variant="success">Confirmed</Badge>,
      cancelled: <Badge variant="danger">Cancelled</Badge>,
      completed: <Badge variant="default">Completed</Badge>,
      rejected: <Badge variant="danger">Rejected</Badge>,
    }
    return badges[status] || <Badge>{status}</Badge>
  }

  const getVerificationBadge = (status: string) => {
    const badges: Record<string, React.ReactNode> = {
      pending: <Badge variant="warning">Verification Pending</Badge>,
      verified: <Badge variant="success">Verified</Badge>,
      rejected: <Badge variant="danger">Rejected</Badge>,
      suspended: <Badge variant="outline">Suspended</Badge>,
    }
    return badges[status] || <Badge>{status}</Badge>
  }

  return (
    <div className="min-h-screen bg-secondary-50">
      {/* Dashboard Header */}
      <div className="border-b border-primary-950 bg-primary-900 print:hidden">
        <div className="container py-8 sm:py-10">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4 sm:gap-5">
              <Avatar
                src={doctor.photo_url}
                fallback={doctor.full_name}
                size="xl"
                className="shrink-0 ring-2 ring-white/25"
              />
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary-200">
                  Doctor workspace
                </p>
                <h1 className="mt-1 truncate font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                  {formatDoctorName(doctor.full_name)}
                </h1>
                <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-primary-100">
                  <span>{getSpecializationName(doctor)}</span>
                  <span className="text-primary-400" aria-hidden="true">·</span>
                  <span className="tabular-nums">{formatExperienceYears(doctor.experience_years)}</span>
                  <span className="text-primary-400" aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {doctor.consultation_fee
                      ? `₹${Number(doctor.consultation_fee).toLocaleString('en-IN')} fee`
                      : 'Fee not set'}
                  </span>
                  <span className="text-primary-400" aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                    {doctor.rating_average.toFixed(1)}
                  </span>
                </p>
              </div>
            </div>
            <div className="shrink-0">{getVerificationBadge(doctor.verification_status)}</div>
          </div>
        </div>
      </div>

      <div className="container py-6 sm:py-8">
        {/* Unified horizontal KPI strip */}
        <div className="mb-7 overflow-hidden rounded-xl border border-secondary-200 bg-white print:hidden" role="region" aria-label="Practice summary">
          <div className="grid grid-cols-2 divide-y divide-secondary-200 sm:grid-cols-3 lg:grid-cols-5 lg:divide-x lg:divide-y-0">
            <div className="p-4 sm:p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-secondary-500">
                Upcoming
              </p>
              <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-secondary-900 sm:text-3xl">
                {localAppointments.filter((a) => {
                  const now = new Date()
                  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
                  return a.status === 'confirmed' && a.appointment_date >= todayStr
                }).length}
              </p>
            </div>
            <div className="border-l border-secondary-200 p-4 sm:p-5 lg:border-l-0">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-secondary-500">
                Completed
              </p>
              <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-secondary-900 sm:text-3xl">
                {localAppointments.filter((a) => a.status === 'completed').length}
              </p>
            </div>
            <div className="p-4 sm:border-l sm:border-t-0 sm:border-secondary-200 sm:p-5 lg:border-l-0">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-secondary-500">
                Pending
              </p>
              <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-secondary-900 sm:text-3xl">
                {localAppointments.filter((a) => a.status === 'pending').length}
              </p>
            </div>
            <div className="border-l border-secondary-200 p-4 sm:border-l-0 sm:p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-secondary-500">
                Schedules
              </p>
              <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-secondary-900 sm:text-3xl">
                {localAvailability.length}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('reports')}
              className="col-span-2 p-4 text-left transition-colors duration-150 hover:bg-primary-50/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-600 sm:border-l sm:border-secondary-200 sm:p-5 lg:col-span-1 lg:border-l-0"
            >
              <span className="block text-xs font-semibold uppercase tracking-[0.08em] text-primary-700">
                Reports sent
              </span>
              <span className="mt-1 block font-display text-2xl font-semibold tabular-nums text-secondary-900 sm:text-3xl">
                {localReports.length}
              </span>
            </button>
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid h-auto w-full grid-cols-2 gap-1 rounded-xl border border-secondary-200 bg-white p-1 sm:grid-cols-3 lg:grid-cols-6 print:hidden">
            {[
              { value: 'overview', label: 'Overview' },
              { value: 'appointments', label: 'Appointments' },
              {
                value: 'reports',
                label: localReports.length > 0 ? `Reports (${localReports.length})` : 'Reports',
              },
              { value: 'hospitals', label: 'Hospitals' },
              { value: 'availability', label: 'Availability' },
              { value: 'profile', label: 'Profile' },
            ].map((tab) => (
              <TabsTrigger
                key={tab.value}
                value={tab.value}
                className="rounded-lg px-3 py-2 text-sm font-medium data-[state=active]:bg-primary-50 data-[state=active]:text-primary-800 data-[state=active]:shadow-none"
              >
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="overview" className="mt-6">
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle>Quick Actions</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Button className="w-full justify-start gap-2" onClick={() => { setEditingAvailability(null); setShowAvailabilityModal(true) }}>
                    <Plus className="h-4 w-4" />
                    Add Availability Slot
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full justify-start gap-2"
                    onClick={() => openNewReport()}
                  >
                    <FilePlus2 className="h-4 w-4" />
                    Give Patient Report
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full justify-start gap-2"
                    onClick={() => { setActiveTab('profile'); setProfileEditRequest((value) => value + 1) }}
                  >
                    <Edit className="h-4 w-4" />
                    Edit Profile
                  </Button>
                  <Button variant="outline" className="w-full justify-start gap-2" onClick={() => setActiveTab('hospitals')}>
                    <Building2 className="h-4 w-4" />
                    Manage Hospital Affiliations
                  </Button>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Star className="h-5 w-5" />
                    Rating Summary
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-8">
                    <div className="text-center">
                      <p className="text-4xl font-bold text-secondary-900">{(doctor.rating_average || 0).toFixed(1)}</p>
                      <RatingStars rating={doctor.rating_average} />
                    </div>
                    <div className="flex-1 space-y-2">
                      <div className="flex items-center gap-3">
                        <span className="w-24 text-sm text-secondary-600">Total Reviews</span>
                        <span className="font-medium">{doctor.rating_count}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="w-24 text-sm text-secondary-600">Verified</span>
                        <span className="font-medium">{doctor.verified_review_count}</span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="appointments" className="mt-6">
            <div className="space-y-4">
              {localAppointments.length === 0 ? (
                <Card>
                  <CardContent className="p-8 text-center">
                    <Calendar className="mx-auto h-12 w-12 text-secondary-300 mb-3" />
                    <h3 className="text-lg font-medium text-secondary-900 mb-1">No appointments yet</h3>
                    <p className="text-secondary-500">Appointments will appear here once patients book</p>
                  </CardContent>
                </Card>
              ) : (
                localAppointments.map((appointment) => {
                  const appointmentReportCount = localReports.filter(
                    (report) => report.appointment_id === appointment.id
                  ).length
                  const canGiveReport = (
                    ELIGIBLE_REPORT_APPOINTMENT_STATUSES as readonly string[]
                  ).includes(appointment.status)

                  return (
                  <Card key={appointment.id}>
                    <CardContent className="p-5">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div className="flex items-center gap-4">
                          <Avatar
                            src={appointment.patient?.avatar_url}
                            fallback={appointment.patient?.full_name}
                            size="lg"
                          />
                          <div>
                            <h3 className="font-semibold text-secondary-900">{appointment.patient?.full_name}</h3>
                            <p className="text-sm text-secondary-500">{appointment.patient?.phone}</p>
                          </div>
                        </div>
                        <div className="flex flex-col sm:flex-row sm:flex-wrap items-start sm:items-center gap-3 sm:justify-end">
                          <div className="flex items-center gap-2 text-sm text-secondary-600">
                            <Calendar className="h-4 w-4" />
                            {formatDate(appointment.appointment_date)}
                          </div>
                          <div className="flex items-center gap-2 text-sm text-secondary-600">
                            <Clock className="h-4 w-4" />
                            {formatTime(appointment.appointment_time)}
                          </div>
                          <div className="flex items-center gap-2 text-sm text-secondary-600">
                            <Building2 className="h-4 w-4" />
                            {appointment.hospital?.name}
                          </div>
                          {getStatusBadge(appointment.status)}
                          {appointmentReportCount > 0 && (
                            <Badge variant="info">
                              {appointmentReportCount}{' '}
                              {appointmentReportCount === 1 ? 'report' : 'reports'}
                            </Badge>
                          )}
                          {appointment.status === 'pending' && (
                            <div className="flex gap-2">
                              <Button size="sm" variant="success" onClick={() => handleAppointmentAction(appointment.id, 'confirmed')} disabled={updatingId === appointment.id}>
                                Confirm
                              </Button>
                              <Button size="sm" variant="destructive" onClick={() => handleAppointmentAction(appointment.id, 'rejected')} disabled={updatingId === appointment.id}>
                                Reject
                              </Button>
                            </div>
                          )}
                          {appointment.status === 'confirmed' && (
                            <Button size="sm" onClick={() => handleAppointmentAction(appointment.id, 'completed')} disabled={updatingId === appointment.id}>
                              Complete
                            </Button>
                          )}
                          {canGiveReport && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                openNewReport({
                                  patientId: appointment.patient_id,
                                  appointmentId: appointment.id,
                                })
                              }
                            >
                              <FilePlus2 className="mr-1.5 h-3.5 w-3.5" />
                              {appointmentReportCount > 0 ? 'Add Report' : 'Give Report'}
                            </Button>
                          )}
                        </div>
                      </div>
                      {appointment.patient_message && (
                        <p className="mt-3 text-sm text-secondary-600 bg-secondary-50 p-3 rounded-lg">
                          <strong>Patient message:</strong> {appointment.patient_message}
                        </p>
                      )}
                    </CardContent>
                  </Card>
                  )
                })
              )}
            </div>
          </TabsContent>

          <TabsContent value="reports" className="mt-6">
            <DoctorReportsSection
              reports={localReports}
              appointments={localAppointments}
              doctorName={doctor.full_name}
              doctorSpecialty={getSpecializationName(doctor)}
              reportsUnavailable={reportsUnavailable}
              draftRequest={reportDraftRequest}
              onReportsChange={setLocalReports}
            />
          </TabsContent>

          <TabsContent value="hospitals" className="mt-6">
            <HospitalAffiliationsSection
              doctorId={doctor.id}
              userId={userId}
              affiliations={affiliations}
              allHospitals={hospitals}
            />
          </TabsContent>

          <TabsContent value="availability" className="mt-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
              <h2 className="text-xl font-semibold text-secondary-900">Weekly Schedule</h2>
              <Button
                onClick={() => { setEditingAvailability(null); setShowAvailabilityModal(true) }}
                disabled={affiliatedHospitals.length === 0}
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Schedule
              </Button>
            </div>
            {affiliatedHospitals.length === 0 && (
              <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700">
                Add a hospital or clinic affiliation first — availability is scheduled per facility.
                <button
                  type="button"
                  onClick={() => setActiveTab('hospitals')}
                  className="ml-2 font-semibold underline"
                >
                  Manage affiliations
                </button>
              </div>
            )}
            <div className="space-y-4">
              {DAYS.map((day, dayIndex) => {
                const daySlots = localAvailability.filter(a => a.day_of_week === dayIndex)
                if (daySlots.length === 0) return null
                return (
                  <Card key={day}>
                    <CardContent className="p-4">
                      <h3 className="font-semibold text-secondary-900 mb-3">{day}</h3>
                      <div className="space-y-2">
                        {daySlots.map((slot) => (
                          <div key={slot.id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-3 bg-secondary-50 rounded-lg">
                            <div className="flex items-center gap-3">
                              <span className="font-medium">{slot.start_time} - {slot.end_time}</span>
                              <Badge variant="outline">{slot.hospital?.name}</Badge>
                            </div>
                            <div className="flex gap-2">
                              <Button variant="ghost" size="sm" aria-label="Edit schedule" onClick={() => { setEditingAvailability(slot); setShowAvailabilityModal(true) }}>
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="sm" aria-label="Delete schedule" className="text-red-600 hover:bg-red-50" onClick={() => setDeleteAvailId(slot.id)} disabled={updatingId === slot.id}>
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
              {localAvailability.length === 0 && (
                <Card>
                  <CardContent className="p-8 text-center">
                    <ClockIcon className="mx-auto h-12 w-12 text-secondary-300 mb-3" />
                    <h3 className="text-lg font-medium text-secondary-900 mb-1">No schedules set</h3>
                    <p className="text-secondary-500 mb-4">Add your weekly availability for patients to book</p>
                    <Button
                      onClick={() => { setEditingAvailability(null); setShowAvailabilityModal(true) }}
                      disabled={affiliatedHospitals.length === 0}
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Add First Schedule
                    </Button>
                  </CardContent>
                </Card>
              )}
            </div>
          </TabsContent>

          <TabsContent value="profile" className="mt-6">
            <DoctorProfileEditor
              doctor={doctor}
              profile={profile}
              specialties={specialties}
              userId={userId}
              editRequest={profileEditRequest}
              onManageAvailability={() => setActiveTab('availability')}
            />
          </TabsContent>
        </Tabs>
      </div>

      {showAvailabilityModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={() => setShowAvailabilityModal(false)}>
          <Card className="w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <CardHeader>
              <CardTitle>{editingAvailability ? 'Edit Schedule' : 'Add Schedule'}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>Day</Label>
                <Select value={availDay} onChange={(e) => setAvailDay(e.target.value)}>
                  {DAYS.map((day, i) => (
                    <option key={i} value={i.toString()}>{day}</option>
                  ))}
                </Select>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label>Start Time</Label>
                  <Input type="time" value={availStartTime} onChange={(e) => setAvailStartTime(e.target.value)} />
                </div>
                <div>
                  <Label>End Time</Label>
                  <Input type="time" value={availEndTime} onChange={(e) => setAvailEndTime(e.target.value)} />
                </div>
              </div>
              <div>
                <Label>Hospital</Label>
                <Select
                  value={availHospitalId}
                  onChange={(e) => setAvailHospitalId(e.target.value)}
                  disabled={affiliatedHospitals.length === 0}
                >
                  {affiliatedHospitals.length === 0 && (
                    <option value="">Add a hospital affiliation first</option>
                  )}
                  {affiliatedHospitals.map((h) => (
                    <option key={h.id} value={h.id}>{h.name}</option>
                  ))}
                </Select>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => setShowAvailabilityModal(false)}>Cancel</Button>
                <Button
                  className="flex-1"
                  onClick={handleSaveAvailability}
                  loading={updatingId === 'availability'}
                  disabled={affiliatedHospitals.length === 0 || !availHospitalId}
                >
                  {editingAvailability ? 'Save Changes' : 'Add Schedule'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
      <ConfirmDialog
        open={Boolean(deleteAvailId)}
        title="Delete this schedule?"
        description="Patients will no longer see this weekly time slot when booking."
        confirmLabel="Delete schedule"
        variant="destructive"
        loading={Boolean(deleteAvailId && updatingId === deleteAvailId)}
        onConfirm={handleConfirmDeleteAvailability}
        onCancel={() => setDeleteAvailId(null)}
      />
    </div>
  )
}
