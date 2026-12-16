'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import { formatDate, formatTime } from '@/lib/utils'
import { formatDoctorName } from '@/lib/utils/doctor'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar } from '@/components/ui/avatar'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { toast } from 'sonner'
import { RatingStars } from '@/components/common/RatingStars'
import { ConfirmDialog } from '@/components/admin/ConfirmDialog'
import { MedicalReportDetailModal } from '@/components/reports/MedicalReportDetailModal'
import { PatientReportsSection } from './PatientReportsSection'
import {
  Calendar, Clock, Heart, Star, Building2, MapPin,
  X, CheckCircle, Clock as ClockIcon, Plus, Settings, FileText
} from 'lucide-react'
import { Appointment, Doctor, MedicalReport, Review } from '@/lib/types'

interface PatientDashboardClientProps {
  user: { id: string; email?: string; full_name?: string; avatar_url?: string }
  upcomingAppointments: (Appointment & { doctor?: Doctor; hospital?: { name: string; address: string } })[]
  pastAppointments: (Appointment & { doctor?: Doctor; hospital?: { name: string; address: string } })[]
  savedDoctors: Doctor[]
  reviews: (Review & { doctor?: Doctor })[]
  medicalReports?: MedicalReport[]
  reportsUnavailable?: boolean
}

export function PatientDashboardClient({ 
  user, 
  upcomingAppointments, 
  pastAppointments, 
  savedDoctors, 
  reviews,
  medicalReports = [],
  reportsUnavailable = false
}: PatientDashboardClientProps) {
  const router = useRouter()
  const supabase = createClient()
  const [activeTab, setActiveTab] = React.useState('upcoming')
  const [viewingReport, setViewingReport] = React.useState<MedicalReport | null>(null)
  const [reportAppointmentFilter, setReportAppointmentFilter] = React.useState<string | null>(null)
  const [updatingId, setUpdatingId] = React.useState<string | null>(null)
  const [cancelTargetId, setCancelTargetId] = React.useState<string | null>(null)
  const [localUpcoming, setLocalUpcoming] = React.useState(upcomingAppointments)
  const [localSaved, setLocalSaved] = React.useState(savedDoctors)

  const activeUpcomingCount = localUpcoming.filter(
    (a) => a.status !== 'cancelled' && a.status !== 'rejected'
  ).length

  React.useEffect(() => {
    setLocalUpcoming(upcomingAppointments)
    setLocalSaved(savedDoctors)
  }, [upcomingAppointments, savedDoctors])
  const getStatusBadge = (status: string) => {
    const badges = {
      pending: <Badge variant="warning">Pending</Badge>,
      confirmed: <Badge variant="success">Confirmed</Badge>,
      cancelled: <Badge variant="danger">Cancelled</Badge>,
      completed: <Badge variant="default">Completed</Badge>,
      rejected: <Badge variant="danger">Rejected</Badge>,
    }
    return badges[status as keyof typeof badges] || <Badge>{status}</Badge>
  }

  const canReview = (appointment: Appointment) => {
    return appointment.status === 'completed' && 
           !reviews.some(r => r.appointment_id === appointment.id)
  }

  const handleConfirmCancelAppointment = async () => {
    if (!cancelTargetId) return
    const appointmentId = cancelTargetId
    setUpdatingId(appointmentId)
    const { error } = await supabase.from('appointments').update({ status: 'cancelled' }).eq('id', appointmentId)
    if (error) {
      toast.error('Could not cancel this appointment. Please try again.')
    } else {
      setLocalUpcoming(prev => prev.map(a => a.id === appointmentId ? { ...a, status: 'cancelled' } : a))
      toast.success('Appointment cancelled.')
    }
    setUpdatingId(null)
    setCancelTargetId(null)
  }

  const handleRemoveSaved = async (doctorId: string) => {
    setUpdatingId(doctorId)
    const { error } = await supabase.from('saved_doctors').delete().eq('doctor_id', doctorId).eq('patient_id', user.id)
    if (error) {
      toast.error('Could not remove saved doctor. Please try again.')
    } else {
      setLocalSaved(prev => prev.filter(d => d.id !== doctorId))
      toast.success('Doctor removed from saved list.')
    }
    setUpdatingId(null)
  }

  const handleTabChange = (nextTab: string) => {
    setActiveTab(nextTab)
    if (nextTab !== 'reports') {
      setReportAppointmentFilter(null)
    }
  }

  const renderAppointmentReportAction = (appointmentId: string) => {
    const linked = medicalReports.filter((report) => report.appointment_id === appointmentId)
    if (linked.length === 0) return null
    if (linked.length === 1) {
      return (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setViewingReport(linked[0])}
        >
          <FileText className="mr-1.5 h-3.5 w-3.5" />
          View Report
        </Button>
      )
    }
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => {
          setReportAppointmentFilter(appointmentId)
          setActiveTab('reports')
        }}
      >
        <FileText className="mr-1.5 h-3.5 w-3.5" />
        View Reports ({linked.length})
      </Button>
    )
  }

  return (
    <div className="min-h-screen bg-secondary-50">
      {/* Dashboard Header */}
      <div className="border-b border-primary-950 bg-primary-900 print:hidden">
        <div className="container py-8 sm:py-10">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary-200">
                Patient dashboard
              </p>
              <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Welcome back, {user.full_name || 'Patient'}
              </h1>
              <p className="mt-1.5 text-sm text-primary-100">
                {activeUpcomingCount > 0
                  ? `You have ${activeUpcomingCount} upcoming appointment${activeUpcomingCount > 1 ? 's' : ''}.`
                  : 'Browse verified specialists, manage visits, and view shared medical reports.'}
              </p>
            </div>
            <div className="shrink-0">
              <Button
                asChild
                className="bg-white font-semibold text-primary-900 hover:bg-primary-50"
              >
                <Link href="/doctors">
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Find Doctors
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Unified horizontal KPI strip */}
      <div className="container py-6 sm:py-8">
        <div className="mb-7 overflow-hidden rounded-xl border border-secondary-200 bg-white print:hidden" role="region" aria-label="Account summary">
          <div className="grid grid-cols-2 divide-y divide-secondary-200 sm:grid-cols-3 lg:grid-cols-5 lg:divide-x lg:divide-y-0">
            <div className="p-4 sm:p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-secondary-500">
                Upcoming
              </p>
              <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-secondary-900 sm:text-3xl">
                {activeUpcomingCount}
              </p>
            </div>
            <div className="border-l border-secondary-200 p-4 sm:p-5 lg:border-l-0">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-secondary-500">
                Completed
              </p>
              <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-secondary-900 sm:text-3xl">
                {pastAppointments.filter((a) => a.status === 'completed').length}
              </p>
            </div>
            <div className="p-4 sm:border-l sm:border-t-0 sm:border-secondary-200 sm:p-5 lg:border-l-0">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-secondary-500">
                Saved
              </p>
              <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-secondary-900 sm:text-3xl">
                {localSaved.length}
              </p>
            </div>
            <div className="border-l border-secondary-200 p-4 sm:border-l-0 sm:p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-secondary-500">
                Reviews
              </p>
              <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-secondary-900 sm:text-3xl">
                {reviews.length}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setReportAppointmentFilter(null)
                setActiveTab('reports')
              }}
              className="col-span-2 p-4 text-left transition-colors duration-150 hover:bg-primary-50/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-600 sm:border-l sm:border-secondary-200 sm:p-5 lg:col-span-1 lg:border-l-0"
            >
              <span className="block text-xs font-semibold uppercase tracking-[0.08em] text-primary-700">
                Reports
              </span>
              <span className="mt-1 block font-display text-2xl font-semibold tabular-nums text-secondary-900 sm:text-3xl">
                {medicalReports.length}
              </span>
            </button>
          </div>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
          <TabsList className="grid h-auto w-full grid-cols-2 gap-1 rounded-xl border border-secondary-200 bg-white p-1 sm:grid-cols-5 print:hidden">
            <TabsTrigger value="upcoming" className="data-[state=active]:bg-primary-50 data-[state=active]:text-primary-800 data-[state=active]:shadow-none">
              Upcoming
            </TabsTrigger>
            <TabsTrigger value="past" className="data-[state=active]:bg-primary-50 data-[state=active]:text-primary-800 data-[state=active]:shadow-none">
              Past
            </TabsTrigger>
            <TabsTrigger value="reports" className="data-[state=active]:bg-primary-50 data-[state=active]:text-primary-800 data-[state=active]:shadow-none">
              {medicalReports.length > 0 ? `Reports (${medicalReports.length})` : 'Reports'}
            </TabsTrigger>
            <TabsTrigger value="saved" className="data-[state=active]:bg-primary-50 data-[state=active]:text-primary-800 data-[state=active]:shadow-none">
              Saved Doctors
            </TabsTrigger>
            <TabsTrigger value="reviews" className="data-[state=active]:bg-primary-50 data-[state=active]:text-primary-800 data-[state=active]:shadow-none">
              My Reviews
            </TabsTrigger>
          </TabsList>

          <TabsContent value="upcoming" className="mt-6">
            {localUpcoming.length === 0 ? (
              <Card>
                <CardContent className="p-8 text-center">
                  <Calendar className="mx-auto h-12 w-12 text-secondary-300 mb-3" />
                  <h3 className="text-lg font-medium text-secondary-900 mb-1">No upcoming appointments</h3>
                  <p className="text-secondary-500 mb-4">Book your first appointment with a verified doctor</p>
                  <Button asChild>
                    <Link href="/doctors">Find Doctors</Link>
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                {localUpcoming.map((appointment) => (
                  <Card key={appointment.id}>
                    <CardContent className="p-5">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div className="flex items-center gap-4">
                          <Avatar 
                            src={appointment.doctor?.photo_url} 
                            fallback={appointment.doctor?.full_name} 
                            size="lg"
                          />
                          <div>
                            <h3 className="font-semibold text-secondary-900">
                              {formatDoctorName(appointment.doctor?.full_name)}
                            </h3>
                            <p className="text-sm text-secondary-500">
                              {appointment.doctor?.specialization?.name || 'Specialist'}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-col sm:flex-row sm:flex-wrap items-start sm:items-center gap-3 sm:justify-end">
                          <div className="flex items-center gap-2 text-sm text-secondary-600">
                            <Calendar className="h-4 w-4" />
                            <span>{formatDate(appointment.appointment_date)}</span>
                          </div>
                          <div className="flex items-center gap-2 text-sm text-secondary-600">
                            <Clock className="h-4 w-4" />
                            <span>{formatTime(appointment.appointment_time)}</span>
                          </div>
                          <div className="flex items-center gap-2 text-sm text-secondary-600">
                            <Building2 className="h-4 w-4" />
                            <span>{appointment.hospital?.name}</span>
                          </div>
                          {getStatusBadge(appointment.status)}
                          {renderAppointmentReportAction(appointment.id)}
                          {appointment.status === 'pending' && (
                            <Button variant="outline" size="sm" onClick={() => setCancelTargetId(appointment.id)} disabled={updatingId === appointment.id}>
                              Cancel
                            </Button>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="past" className="mt-6">
            {pastAppointments.length === 0 ? (
              <Card>
                <CardContent className="p-8 text-center">
                  <ClockIcon className="mx-auto h-12 w-12 text-secondary-300 mb-3" />
                  <h3 className="text-lg font-medium text-secondary-900 mb-1">No past appointments</h3>
                  <p className="text-secondary-500 mb-4">Your appointment history will appear here</p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                {pastAppointments.map((appointment) => (
                  <Card key={appointment.id}>
                    <CardContent className="p-5">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div className="flex items-center gap-4">
                          <Avatar 
                            src={appointment.doctor?.photo_url} 
                            fallback={appointment.doctor?.full_name} 
                            size="lg"
                          />
                          <div>
                            <h3 className="font-semibold text-secondary-900">
                              {formatDoctorName(appointment.doctor?.full_name)}
                            </h3>
                            <p className="text-sm text-secondary-500">
                              {appointment.doctor?.specialization?.name || 'Specialist'}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-col sm:flex-row sm:flex-wrap items-start sm:items-center gap-3 sm:justify-end">
                          <div className="flex items-center gap-2 text-sm text-secondary-600">
                            <Calendar className="h-4 w-4" />
                            <span>{formatDate(appointment.appointment_date)}</span>
                          </div>
                          {getStatusBadge(appointment.status)}
                          {renderAppointmentReportAction(appointment.id)}
                          {canReview(appointment) && (
                            <Button size="sm" asChild>
                              <Link href={`/doctors/${appointment.doctor_id}?tab=reviews`}>
                                <Star className="h-4 w-4 mr-2 fill-amber-500 text-amber-500" />
                                Write Review
                              </Link>
                            </Button>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="reports" className="mt-6">
            <PatientReportsSection
              reports={medicalReports}
              patientName={user.full_name}
              reportsUnavailable={reportsUnavailable}
              appointmentFilterId={reportAppointmentFilter}
              onClearAppointmentFilter={() => setReportAppointmentFilter(null)}
            />
          </TabsContent>

          <TabsContent value="saved" className="mt-6">
            {localSaved.length === 0 ? (
              <Card>
                <CardContent className="p-8 text-center">
                  <Heart className="mx-auto h-12 w-12 text-secondary-300 mb-3" />
                  <h3 className="text-lg font-medium text-secondary-900 mb-1">No saved doctors yet</h3>
                  <p className="text-secondary-500 mb-4">Save doctors to easily compare and book later</p>
                  <Button asChild>
                    <Link href="/doctors">Find Doctors</Link>
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {localSaved.map((doctor) => (
                  <Card key={doctor.id}>
                    <CardContent className="p-4">
                      <div className="flex items-start gap-3">
                        <Avatar 
                          src={doctor.photo_url} 
                          fallback={doctor.full_name} 
                          size="md"
                        />
                        <div className="flex-1 min-w-0">
                          <h3 className="font-medium text-secondary-900 truncate">
                            {formatDoctorName(doctor.full_name)}
                          </h3>
                          <p className="text-sm text-secondary-500 truncate">
                            {doctor.specialization?.name || 'Specialist'}
                          </p>
                          <div className="flex items-center gap-3 mt-2 text-xs text-secondary-500">
                            {doctor.rating_average > 0 && (
                              <span className="flex items-center gap-1">
                                <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                                {doctor.rating_average.toFixed(1)}
                              </span>
                            )}
                            {doctor.distance_km != null && (
                              <span className="flex items-center gap-1">
                                <MapPin className="h-3 w-3" />
                                {doctor.distance_km.toFixed(1)} km
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="mt-3 flex gap-2">
                        <Button variant="outline" size="sm" className="flex-1" asChild>
                          <Link href={`/doctors/${doctor.id}`}>View</Link>
                        </Button>
                        <Button variant="ghost" size="sm" aria-label={`Remove ${formatDoctorName(doctor.full_name)} from saved doctors`} onClick={() => handleRemoveSaved(doctor.id)} disabled={updatingId === doctor.id}>
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="reviews" className="mt-6">
            {reviews.length === 0 ? (
              <Card>
                <CardContent className="p-8 text-center">
                  <Star className="mx-auto h-12 w-12 text-secondary-300 mb-3" />
                  <h3 className="text-lg font-medium text-secondary-900 mb-1">No reviews yet</h3>
                  <p className="text-secondary-500 mb-4">Your reviews will appear here after completed appointments</p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                {reviews.map((review) => (
                  <Card key={review.id}>
                    <CardContent className="p-5">
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                        <div className="flex items-start gap-3">
                          <Avatar 
                            src={review.doctor?.photo_url} 
                            fallback={review.doctor?.full_name} 
                            size="md"
                          />
                          <div>
                            <h3 className="font-semibold text-secondary-900">
                              {formatDoctorName(review.doctor?.full_name)}
                            </h3>
                            <p className="text-sm text-secondary-500">
                              {review.doctor?.specialization?.name || 'Specialist'}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <RatingStars rating={review.rating} size="sm" showValue />
                          <Badge variant={review.status === 'published' ? 'success' : 'outline'}>
                            {review.status}
                          </Badge>
                        </div>
                      </div>
                      {review.review_text && (
                        <p className="mt-3 text-secondary-600">{review.review_text}</p>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>

      <MedicalReportDetailModal
        report={viewingReport}
        onClose={() => setViewingReport(null)}
        fallbackPatientName={user.full_name}
      />
      <ConfirmDialog
        open={Boolean(cancelTargetId)}
        title="Cancel this appointment?"
        description="The doctor will be notified that your request was cancelled."
        confirmLabel="Cancel appointment"
        variant="destructive"
        loading={Boolean(cancelTargetId && updatingId === cancelTargetId)}
        onConfirm={handleConfirmCancelAppointment}
        onCancel={() => setCancelTargetId(null)}
      />
    </div>
  )
}
