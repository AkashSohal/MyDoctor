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
import { RatingStars } from '@/components/common/RatingStars'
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
    if (!error) {
      setLocalAppointments(prev => prev.map(a => a.id === appointmentId ? { ...a, status } : a))
    }
    setUpdatingId(null)
  }

  const handleSaveAvailability = async () => {
    if (!availHospitalId) {
      setUpdatingId(null)
      setShowAvailabilityModal(false)
      return
    }
    setUpdatingId('availability')
    if (editingAvailability) {
      const { error } = await supabase
        .from('availability')
        .update({
          day_of_week: parseInt(availDay),
          start_time: availStartTime,
          end_time: availEndTime,
          hospital_id: availHospitalId,
        })
        .eq('id', editingAvailability.id)
      if (!error) {
        setLocalAvailability(prev => prev.map(a =>
          a.id === editingAvailability.id
            ? { ...a, day_of_week: parseInt(availDay), start_time: availStartTime, end_time: availEndTime, hospital_id: availHospitalId, hospital: hospitals.find(h => h.id === availHospitalId) }
            : a
        ))
      }
    } else {
      const { data, error } = await supabase
        .from('availability')
        .insert({
          doctor_id: doctor.id,
          day_of_week: parseInt(availDay),
          start_time: availStartTime,
          end_time: availEndTime,
          hospital_id: availHospitalId,
          is_active: true,
        })
        .select()
        .single()
      if (!error && data) {
        setLocalAvailability(prev => [...prev, { ...data, hospital: hospitals.find(h => h.id === availHospitalId) }])
      }
    }
    setShowAvailabilityModal(false)
    setEditingAvailability(null)
    setUpdatingId(null)
  }

  const handleDeleteAvailability = async (id: string) => {
    if (!confirm('Delete this schedule?')) return
    setUpdatingId(id)
    const { error } = await supabase.from('availability').delete().eq('id', id)
    if (!error) {
      setLocalAvailability(prev => prev.filter(a => a.id !== id))
    }
    setUpdatingId(null)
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
      {/* Welcome Banner */}
      <div className="relative overflow-hidden bg-gradient-to-br from-primary-600 via-primary-700 to-teal-600 print:hidden">
        <div className="absolute inset-0">
          <div className="absolute top-10 right-10 w-48 h-48 rounded-full bg-white/10 blur-3xl" />
          <div className="absolute bottom-10 left-10 w-64 h-64 rounded-full bg-teal-500/20 blur-3xl" />
          <div className="absolute inset-0 bg-grid opacity-10" />
        </div>
        <div className="relative z-10 container py-8 sm:py-10">
          <div className="flex flex-col sm:flex-row sm:items-center gap-6">
            <Avatar src={doctor.photo_url} fallback={doctor.full_name} size="xl" className="ring-4 ring-white/20 shadow-xl" />
            <div className="flex-1">
              <h1 className="text-2xl sm:text-3xl font-bold text-white mb-2">{formatDoctorName(doctor.full_name)}</h1>
              <p className="text-primary-100 mb-3">{getSpecializationName(doctor)} • {formatExperienceYears(doctor.experience_years)}</p>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/20 backdrop-blur-sm text-white text-sm font-medium">
                  {doctor.consultation_fee ? `₹${doctor.consultation_fee}` : 'Fee not set'}
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/20 backdrop-blur-sm text-white text-sm">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  {doctor.rating_average.toFixed(1)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="container py-6">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 mb-8 -mt-12 relative z-10 print:hidden">
          <Card className="border-0 shadow-card overflow-hidden">
            <div className="h-1 bg-gradient-to-r from-primary-500 to-teal-500" />
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-primary-500 to-teal-500 flex items-center justify-center shadow-lg">
                  <Calendar className="h-6 w-6 text-white" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-secondary-900">
                    {localAppointments.filter(a => a.status === 'confirmed' && a.appointment_date >= new Date().toISOString().split('T')[0]).length}
                  </p>
                  <p className="text-sm text-secondary-500">Upcoming</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="border-0 shadow-card overflow-hidden">
            <div className="h-1 bg-gradient-to-r from-green-500 to-emerald-500" />
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-green-500 to-emerald-500 flex items-center justify-center shadow-lg">
                  <CheckCircle className="h-6 w-6 text-white" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-secondary-900">
                    {localAppointments.filter(a => a.status === 'completed').length}
                  </p>
                  <p className="text-sm text-secondary-500">Completed</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="border-0 shadow-card overflow-hidden">
            <div className="h-1 bg-gradient-to-r from-amber-500 to-orange-500" />
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center shadow-lg">
                  <Clock className="h-6 w-6 text-white" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-secondary-900">
                    {localAppointments.filter(a => a.status === 'pending').length}
                  </p>
                  <p className="text-sm text-secondary-500">Pending</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="border-0 shadow-card overflow-hidden">
            <div className="h-1 bg-gradient-to-r from-purple-500 to-pink-500" />
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center shadow-lg">
                  <Stethoscope className="h-6 w-6 text-white" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-secondary-900">{localAvailability.length}</p>
                  <p className="text-sm text-secondary-500">Schedules</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <button
            type="button"
            onClick={() => setActiveTab('reports')}
            className="col-span-2 md:col-span-1 rounded-xl text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
          >
            <Card className="h-full border-0 shadow-card overflow-hidden transition-shadow hover:shadow-md">
              <div className="h-1 bg-gradient-to-r from-sky-500 to-blue-600" />
              <CardContent className="p-6">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 flex items-center justify-center shadow-lg">
                    <FileText className="h-6 w-6 text-white" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-secondary-900">{localReports.length}</p>
                    <p className="text-sm text-secondary-500">Reports Sent</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </button>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 h-auto gap-1 bg-white rounded-xl shadow-sm p-1.5 print:hidden">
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
                className="rounded-lg px-3 py-2.5 font-medium data-[state=active]:bg-primary-100 data-[state=active]:text-primary-700"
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
                              <Button variant="ghost" size="sm" onClick={() => { setEditingAvailability(slot); setShowAvailabilityModal(true) }}>
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="sm" className="text-red-600 hover:bg-red-50" onClick={() => handleDeleteAvailability(slot.id)} disabled={updatingId === slot.id}>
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
    </div>
  )
}
