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
import { RatingStars } from '@/components/common/RatingStars'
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
  const [localUpcoming, setLocalUpcoming] = React.useState(upcomingAppointments)
  const [localSaved, setLocalSaved] = React.useState(savedDoctors)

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

  const handleCancelAppointment = async (appointmentId: string) => {
    if (!confirm('Cancel this appointment?')) return
    setUpdatingId(appointmentId)
    const { error } = await supabase.from('appointments').update({ status: 'cancelled' }).eq('id', appointmentId)
    if (!error) {
      setLocalUpcoming(prev => prev.map(a => a.id === appointmentId ? { ...a, status: 'cancelled' } : a))
    }
    setUpdatingId(null)
  }

  const handleRemoveSaved = async (doctorId: string) => {
    setUpdatingId(doctorId)
    const { error } = await supabase.from('saved_doctors').delete().eq('doctor_id', doctorId).eq('patient_id', user.id)
    if (!error) {
      setLocalSaved(prev => prev.filter(d => d.id !== doctorId))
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
      {/* Welcome Banner */}
      <div className="relative overflow-hidden bg-gradient-to-br from-primary-600 via-primary-700 to-teal-600 print:hidden">
        <div className="absolute inset-0">
          <div className="absolute top-10 right-10 w-48 h-48 rounded-full bg-white/10 blur-3xl" />
          <div className="absolute bottom-10 left-10 w-64 h-64 rounded-full bg-teal-500/20 blur-3xl" />
          <div className="absolute inset-0 bg-grid opacity-10" />
        </div>
        <div className="relative z-10 container py-8 sm:py-10">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-white mb-2">
                Welcome back, {user.full_name || 'Patient'} 👋
              </h1>
              <p className="text-primary-100">
                {upcomingAppointments.length > 0 
                  ? `You have ${upcomingAppointments.length} upcoming appointment${upcomingAppointments.length > 1 ? 's' : ''}`
                  : 'Ready to find your next doctor?'
                }
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Link href="/doctors">
                <Button className="bg-white text-primary-600 hover:bg-primary-50 shadow-lg hover:shadow-xl transition-all duration-300 font-semibold">
                  <Plus className="h-4 w-4 mr-2" />
                  Find Doctors
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Stats Cards */}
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
                    {upcomingAppointments.filter(a => a.status === 'confirmed').length}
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
                    {pastAppointments.filter(a => a.status === 'completed').length}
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
                  <Heart className="h-6 w-6 text-white" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-secondary-900">{savedDoctors.length}</p>
                  <p className="text-sm text-secondary-500">Saved</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-card overflow-hidden">
            <div className="h-1 bg-gradient-to-r from-purple-500 to-pink-500" />
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center shadow-lg">
                  <Star className="h-6 w-6 text-white" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-secondary-900">{reviews.length}</p>
                  <p className="text-sm text-secondary-500">Reviews</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <button
            type="button"
            onClick={() => {
              setReportAppointmentFilter(null)
              setActiveTab('reports')
            }}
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
                    <p className="text-2xl font-bold text-secondary-900">{medicalReports.length}</p>
                    <p className="text-sm text-secondary-500">Reports</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </button>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
          <TabsList className="grid w-full grid-cols-2 h-auto gap-1 sm:h-10 sm:grid-cols-5 print:hidden">
            <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
            <TabsTrigger value="past">Past</TabsTrigger>
            <TabsTrigger value="reports">
              {medicalReports.length > 0 ? `Reports (${medicalReports.length})` : 'Reports'}
            </TabsTrigger>
            <TabsTrigger value="saved">Saved Doctors</TabsTrigger>
            <TabsTrigger value="reviews">My Reviews</TabsTrigger>
          </TabsList>

          <TabsContent value="upcoming" className="mt-6">
            {localUpcoming.length === 0 ? (
              <Card>
                <CardContent className="p-8 text-center">
                  <Calendar className="mx-auto h-12 w-12 text-secondary-300 mb-3" />
                  <h3 className="text-lg font-medium text-secondary-900 mb-1">No upcoming appointments</h3>
                  <p className="text-secondary-500 mb-4">Book your first appointment with a verified doctor</p>
                  <Link href="/doctors">
                    <Button>Find Doctors</Button>
                  </Link>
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
                            <Button variant="outline" size="sm" onClick={() => handleCancelAppointment(appointment.id)} disabled={updatingId === appointment.id}>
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
                            <Link href={`/doctors/${appointment.doctor_id}`}>
                              <Button size="sm">
                                <Star className="h-4 w-4 mr-2 fill-amber-500 text-amber-500" />
                                Write Review
                              </Button>
                            </Link>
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
                  <Link href="/doctors">
                    <Button>Find Doctors</Button>
                  </Link>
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
                            {doctor.distance_km && (
                              <span className="flex items-center gap-1">
                                <MapPin className="h-3 w-3" />
                                {doctor.distance_km.toFixed(1)} km
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="mt-3 flex gap-2">
                        <Link href={`/doctors/${doctor.id}`}>
                          <Button variant="outline" size="sm" className="flex-1">View</Button>
                        </Link>
                        <Button variant="ghost" size="sm" onClick={() => handleRemoveSaved(doctor.id)} disabled={updatingId === doctor.id}>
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
    </div>
  )
}
