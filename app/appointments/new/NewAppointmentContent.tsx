'use client'

import * as React from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/utils/supabase/client'
import { formatDate, formatTime, cn } from '@/lib/utils'
import { formatDoctorName, formatExperienceYears } from '@/lib/utils/doctor'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Avatar } from '@/components/ui/avatar'
import { 
  Calendar, Clock, User, Phone, Mail, Stethoscope, Building2, 
  CheckCircle, AlertCircle, Loader2
} from 'lucide-react'
import { Doctor, Hospital, Availability } from '@/lib/types'

const supabase = createClient()

function formatLocalDate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function NewAppointmentContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const doctorId = searchParams.get('doctor')
  const preferredHospitalId = searchParams.get('hospital')

  const [step, setStep] = React.useState(1)
  const [doctorLoading, setDoctorLoading] = React.useState(Boolean(doctorId))
  const [doctorError, setDoctorError] = React.useState<string | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [submitError, setSubmitError] = React.useState<string | null>(null)
  const [bookedStatus, setBookedStatus] = React.useState<'pending' | 'confirmed'>('pending')
  const [doctor, setDoctor] = React.useState<Doctor | null>(null)
  const [hospitals, setHospitals] = React.useState<Hospital[]>([])
  const [availability, setAvailability] = React.useState<Availability[]>([])
  const [selectedHospital, setSelectedHospital] = React.useState<string>('')
  const [selectedDate, setSelectedDate] = React.useState<string>('')
  const [selectedSlot, setSelectedSlot] = React.useState<string>('')
  const [formData, setFormData] = React.useState({
    fullName: '',
    phone: '',
    email: '',
    age: '',
    message: '',
  })

  const loadDoctor = React.useCallback(async () => {
    if (!doctorId) {
      setDoctorLoading(false)
      setDoctorError('Please choose a doctor before booking an appointment.')
      return
    }
    setDoctorLoading(true)
    setDoctorError(null)
    try {
      const { data, error } = await supabase
        .from('doctors')
        .select(`
          *,
          specialization:specialties(name),
          availability(*)
        `)
        .eq('id', doctorId)
        .eq('verification_status', 'verified')
        .maybeSingle()

      if (error || !data) {
        setDoctor(null)
        setDoctorError('We could not find this verified doctor profile. Please pick another doctor.')
        return
      }

      const { data: doctorHospitals } = await supabase
        .from('doctor_hospitals')
        .select('hospital:hospitals(id, name, address, latitude, longitude, verification_status, is_active)')
        .eq('doctor_id', doctorId)

      type BookableHospital = Hospital & {
        verification_status?: string | null
        is_active?: boolean | null
      }
      const hospitalsList = (
        (doctorHospitals || []) as unknown as Array<{ hospital: BookableHospital | null }>
      )
        .map((dh) => dh.hospital)
        .filter(
          (hospital): hospital is BookableHospital =>
            Boolean(hospital) &&
            hospital?.verification_status === 'verified' &&
            hospital.is_active !== false
        ) as Hospital[]

      setDoctor(data)
      setHospitals(hospitalsList)
      setAvailability(data.availability || [])
      const matchedHospital = preferredHospitalId
        ? hospitalsList.find((h) => h.id === preferredHospitalId)
        : undefined
      if (matchedHospital) {
        setSelectedHospital(matchedHospital.id)
      } else if (hospitalsList[0]) {
        setSelectedHospital(hospitalsList[0].id)
      }
    } catch {
      setDoctor(null)
      setDoctorError('We could not load doctor details right now. Please try again.')
    } finally {
      setDoctorLoading(false)
    }
  }, [doctorId, preferredHospitalId])

  React.useEffect(() => {
    loadDoctor()
  }, [loadDoctor])

  const selectedDayOfWeek = selectedDate
    ? new Date(`${selectedDate}T00:00:00`).getDay()
    : -1

  const filteredSlots = availability.filter(
    (a) =>
      a.hospital_id === selectedHospital &&
      a.is_active &&
      a.day_of_week === selectedDayOfWeek
  )

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (loading) return
    setSubmitError(null)

    if (!doctorId || !selectedHospital || !selectedDate || !selectedSlot) {
      setSubmitError('Please choose a hospital, date, and time slot before submitting.')
      return
    }

    setLoading(true)

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        const redirect = encodeURIComponent(`/appointments/new?doctor=${doctorId}`)
        router.push(`/auth/login?redirect=${redirect}`)
        return
      }

      // The chosen slot must still be an active published slot for that weekday
      const selectedDay = new Date(`${selectedDate}T00:00:00`).getDay()
      const slotStillAvailable = availability.some(
        (a) =>
          a.hospital_id === selectedHospital &&
          a.day_of_week === selectedDay &&
          a.is_active &&
          a.start_time.slice(0, 5) === selectedSlot.slice(0, 5)
      )

      if (!slotStillAvailable) {
        setSubmitError('That time slot is no longer available. Please choose another date or time.')
        return
      }

      // Guard against the slot being taken between page load and submission
      const { data: conflicting, error: conflictError } = await supabase
        .from('appointments')
        .select('id')
        .eq('doctor_id', doctorId)
        .eq('hospital_id', selectedHospital)
        .eq('appointment_date', selectedDate)
        .eq('appointment_time', selectedSlot)
        .in('status', ['pending', 'confirmed'])
        .limit(1)

      if (conflictError) {
        setSubmitError('We could not verify that this slot is still free. Please try again.')
        return
      }

      if (conflicting && conflicting.length > 0) {
        setSubmitError('This slot was just booked by someone else. Please pick another time.')
        return
      }

      // Prevent the same patient double-booking the same slot
      const { data: existingMine } = await supabase
        .from('appointments')
        .select('id')
        .eq('doctor_id', doctorId)
        .eq('patient_id', user.id)
        .eq('appointment_date', selectedDate)
        .eq('appointment_time', selectedSlot)
        .in('status', ['pending', 'confirmed'])
        .limit(1)

      if (existingMine && existingMine.length > 0) {
        setSubmitError('You already have an appointment with this doctor at the selected time.')
        return
      }

      const { data: inserted, error } = await supabase
        .from('appointments')
        .insert({
          doctor_id: doctorId,
          hospital_id: selectedHospital,
          patient_id: user.id,
          appointment_date: selectedDate,
          appointment_time: selectedSlot,
          patient_message: formData.message,
          status: 'pending',
        })
        .select('id, status')
        .single()

      if (error) {
        // 23505 = unique_violation on the DB's live-slot index (someone booked it)
        setSubmitError(
          error.code === '23505'
            ? 'That time slot was just taken by someone else. Please pick a different time.'
            : `We could not submit your appointment request: ${error.message}`
        )
        return
      }

      setBookedStatus(inserted?.status === 'confirmed' ? 'confirmed' : 'pending')
      setStep(6)
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Something went wrong while booking. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  const steps = [
    { num: 1, label: 'Doctor' },
    { num: 2, label: 'Hospital' },
    { num: 3, label: 'Date' },
    { num: 4, label: 'Time' },
    { num: 5, label: 'Details' },
  ]

  return (
    <div className="min-h-screen bg-secondary-50">
      {/* Progress Steps */}
      <div className="sticky top-16 z-40 border-b border-secondary-200 bg-white">
        <div className="container">
          <div className="flex items-center justify-between py-4">
            <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto scrollbar-hide px-4">
              {steps.map((s, i) => (
                <React.Fragment key={s.num}>
                  <div className={cn(
                    'flex shrink-0 items-center gap-2 px-2.5 sm:px-3 py-2 rounded-lg transition-colors',
                    i < step - 1 ? 'bg-primary-100 text-primary-700' :
                    i === step - 1 ? 'bg-primary-600 text-white' :
                    'bg-secondary-100 text-secondary-500'
                  )}>
                    {i < step - 1 ? (
                      <CheckCircle className="h-4 w-4" />
                    ) : (
                      <span className="w-6 h-6 flex items-center justify-center rounded-full text-sm font-medium">
                        {s.num}
                      </span>
                    )}
                    <span className="hidden sm:inline font-medium">{s.label}</span>
                  </div>
                  {i < steps.length - 1 && (
                    <div className={cn(
                      'hidden sm:block h-1 w-12 shrink-0 rounded transition-colors',
                      i < step - 1 ? 'bg-primary-600' : 'bg-secondary-200'
                    )} />
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="container py-6">
        {doctorLoading ? (
          <Card>
            <CardContent className="p-8 text-center">
              <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary-600 mb-3" />
              <p className="text-secondary-500">Loading doctor details...</p>
            </CardContent>
          </Card>
        ) : !doctor ? (
          <Card className="mx-auto max-w-xl">
            <CardContent className="p-8 text-center">
              <Stethoscope className="mx-auto mb-3 h-10 w-10 text-secondary-400" />
              <h2 className="text-lg font-semibold text-secondary-900">Select a doctor to book</h2>
              <p className="mt-1.5 text-sm text-secondary-500">
                {doctorError || 'Choose a verified doctor from our directory to schedule an appointment.'}
              </p>
              <Button asChild className="mt-5">
                <Link href="/doctors">Browse Doctors</Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="max-w-3xl mx-auto">
            {/* Step 1: Doctor Confirmation */}
            {step === 1 && (
              <Card>
                <CardHeader>
                  <CardTitle>Confirm Doctor</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-start gap-4">
                    <Avatar src={doctor.photo_url} fallback={doctor.full_name} size="xl" />
                    <div className="flex-1">
                      <h3 className="text-lg font-semibold text-secondary-900">{formatDoctorName(doctor.full_name)}</h3>
                      <p className="text-secondary-500">{doctor.specialization?.name || 'Specialist'}</p>
                      <div className="flex flex-wrap gap-3 mt-2 text-sm text-secondary-600">
                        <span className="flex items-center gap-1">
                          <Stethoscope className="h-4 w-4" />
                          {formatExperienceYears(doctor.experience_years)}
                        </span>
                        <span className="flex items-center gap-1">
                          <Building2 className="h-4 w-4" />
                          {hospitals.length} {hospitals.length === 1 ? 'hospital' : 'hospitals'}
                        </span>
                        <span className="flex items-center gap-1">
                          ₹{doctor.consultation_fee} consultation
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="mt-6 flex gap-3">
                    <Button onClick={() => setStep(2)} className="flex-1" size="lg">
                      Continue
                    </Button>
                    <Button variant="outline" onClick={() => router.back()}>
                      Change Doctor
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Step 2: Hospital Selection */}
            {step === 2 && (
              <Card>
                <CardHeader>
                  <CardTitle>Select Hospital / Clinic</CardTitle>
                </CardHeader>
                <CardContent>
                  {hospitals.length === 0 ? (
                    <div className="py-8 text-center">
                      <Building2 className="mx-auto mb-3 h-10 w-10 text-secondary-300" />
                      <p className="text-sm text-secondary-500">
                        This doctor does not have any verified hospital locations listed for booking yet.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {hospitals.map((hospital) => (
                        <button
                          key={hospital.id}
                          type="button"
                          onClick={() => {
                            if (selectedHospital !== hospital.id) {
                              setSelectedDate('')
                              setSelectedSlot('')
                            }
                            setSelectedHospital(hospital.id)
                            setStep(3)
                          }}
                          className={cn(
                            'w-full p-4 rounded-lg border-2 text-left transition-colors',
                            selectedHospital === hospital.id
                              ? 'border-primary-500 bg-primary-50'
                              : 'border-secondary-200 hover:border-primary-300'
                          )}
                        >
                          <div className="flex items-center gap-3">
                            <div className={cn(
                              'w-10 h-10 rounded-lg flex items-center justify-center',
                              selectedHospital === hospital.id
                                ? 'bg-primary-600 text-white'
                                : 'bg-secondary-100 text-secondary-600'
                            )}>
                              <Building2 className="h-5 w-5" />
                            </div>
                            <div>
                              <h4 className="font-medium text-secondary-900">{hospital.name}</h4>
                              <p className="text-sm text-secondary-500">{hospital.address}</p>
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="mt-4 flex gap-3">
                    <Button type="button" variant="outline" onClick={() => setStep(1)}>Back</Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Step 3: Date Selection */}
            {step === 3 && (
              <Card>
                <CardHeader>
                  <CardTitle>Select Date</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="grid grid-cols-7 gap-1 mb-4">
                      {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                        <div key={d} className="text-center text-sm font-medium text-secondary-500 py-2">{d}</div>
                      ))}
                    </div>
                    <div className="grid grid-cols-7 gap-1">
                      {Array.from({ length: 42 }, (_, i) => {
                        const date = new Date()
                        date.setHours(0, 0, 0, 0)
                        date.setDate(date.getDate() + i - date.getDay())
                        const dateStr = formatLocalDate(date)
                        const todayStart = new Date()
                        todayStart.setHours(0, 0, 0, 0)
                        const isPast = date < todayStart
                        const isSelected = selectedDate === dateStr
                        const hasSlots = availability.some(a =>
                          a.hospital_id === selectedHospital &&
                          a.day_of_week === date.getDay() &&
                          a.is_active
                        )

                        return (
                          <button
                            key={dateStr}
                            type="button"
                            onClick={() => {
                              if (!isPast && hasSlots) {
                                if (selectedDate !== dateStr) setSelectedSlot('')
                                setSelectedDate(dateStr)
                              }
                            }}
                            disabled={isPast || !hasSlots}
                            className={cn(
                              'aspect-square rounded-lg text-sm font-medium transition-colors',
                              isPast ? 'text-secondary-300 cursor-not-allowed' :
                              isSelected ? 'bg-primary-600 text-white' :
                              hasSlots ? 'hover:bg-primary-100 text-primary-700 cursor-pointer' :
                              'text-secondary-400 cursor-not-allowed'
                            )}
                          >
                            {date.getDate()}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                  <div className="mt-4 flex gap-3">
                    <Button type="button" variant="outline" onClick={() => setStep(2)}>Back</Button>
                    <Button type="button" onClick={() => setStep(4)} disabled={!selectedDate} className="flex-1">
                      Continue
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Step 4: Time Slot Selection */}
            {step === 4 && (
              <Card>
                <CardHeader>
                  <CardTitle>Select Time Slot</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-secondary-500 mb-4">
                    Available on {selectedDate ? formatDate(`${selectedDate}T00:00:00`) : 'selected date'}
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {filteredSlots.map((slot) => (
                      <button
                        key={`${slot.start_time}-${slot.end_time}`}
                        type="button"
                        onClick={() => { setSelectedSlot(slot.start_time); setStep(5); }}
                        className={cn(
                          'p-4 rounded-lg border-2 text-center transition-colors',
                          selectedSlot === slot.start_time
                            ? 'border-primary-600 bg-primary-600 text-white'
                            : 'border-secondary-200 hover:border-primary-300'
                        )}
                      >
                        <div className="flex items-center justify-center gap-2">
                          <Clock className={cn('h-5 w-5', selectedSlot === slot.start_time ? 'text-white' : 'text-primary-600')} />
                          <span className={cn('font-medium', selectedSlot === slot.start_time ? 'text-white' : 'text-secondary-900')}>
                            {formatTime(slot.start_time)} - {formatTime(slot.end_time)}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                  {filteredSlots.length === 0 && (
                    <div className="text-center py-8">
                      <Clock className="mx-auto h-12 w-12 text-secondary-300 mb-3" />
                      <p className="text-secondary-500">No available slots for this date</p>
                    </div>
                  )}
                  <div className="mt-4 flex gap-3">
                    <Button type="button" variant="outline" onClick={() => setStep(3)}>Back</Button>
                    <Button type="button" onClick={() => setStep(5)} disabled={!selectedSlot} className="flex-1">
                      Continue
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Step 5: Patient Details */}
            {step === 5 && (
              <Card>
                <CardHeader>
                  <CardTitle>Patient Details</CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <Label htmlFor="fullName">Full Name</Label>
                        <Input
                          id="fullName"
                          value={formData.fullName}
                          onChange={(e) => setFormData(prev => ({ ...prev, fullName: e.target.value }))}
                          required
                        />
                      </div>
                      <div>
                        <Label htmlFor="age">Age</Label>
                        <Input
                          id="age"
                          type="number"
                          value={formData.age}
                          onChange={(e) => setFormData(prev => ({ ...prev, age: e.target.value }))}
                          required
                        />
                      </div>
                      <div>
                        <Label htmlFor="phone">Phone</Label>
                        <Input
                          id="phone"
                          type="tel"
                          value={formData.phone}
                          onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                          required
                        />
                      </div>
                      <div>
                        <Label htmlFor="email">Email</Label>
                        <Input
                          id="email"
                          type="email"
                          value={formData.email}
                          onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                        />
                      </div>
                    </div>
                    <div>
                      <Label htmlFor="message">Optional Message for Doctor</Label>
                      <Textarea
                        id="message"
                        value={formData.message}
                        onChange={(e) => setFormData(prev => ({ ...prev, message: e.target.value }))}
                        rows={3}
                        placeholder="Any symptoms, concerns, or specific reason for visit..."
                      />
                    </div>

                    {/* Appointment Summary */}
                    <div className="bg-secondary-50 rounded-xl p-4">
                      <h4 className="font-medium text-secondary-900 mb-3">Appointment Summary</h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-secondary-600">Doctor</span>
                          <span className="font-medium">{formatDoctorName(doctor.full_name)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-secondary-600">Hospital</span>
                          <span className="font-medium">
                            {hospitals.find(h => h.id === selectedHospital)?.name}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-secondary-600">Date</span>
                          <span className="font-medium">{selectedDate ? formatDate(`${selectedDate}T00:00:00`) : '-'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-secondary-600">Time</span>
                          <span className="font-medium">{selectedSlot ? formatTime(selectedSlot) : '-'}</span>
                        </div>
                        <div className="flex justify-between border-t border-secondary-200 pt-2">
                          <span className="text-secondary-600">Fee</span>
                          <span className="font-medium">₹{doctor.consultation_fee}</span>
                        </div>
                      </div>
                    </div>

                    {submitError && (
                      <div
                        role="alert"
                        className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                      >
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{submitError}</span>
                      </div>
                    )}

                    <div className="flex gap-3 pt-4">
                      <Button type="button" variant="outline" onClick={() => setStep(4)}>Back</Button>
                      <Button type="submit" className="flex-1" loading={loading}>
                        {loading ? 'Booking...' : 'Confirm Appointment'}
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            )}

            {/* Confirmation */}
            {step === 6 && (
              <Card>
                <CardContent className="p-8 text-center">
                  <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
                    <CheckCircle className="h-8 w-8 text-green-600" />
                  </div>
                  <h3 className="text-2xl font-bold text-secondary-900 mb-2">
                    {bookedStatus === 'confirmed' ? 'Appointment Confirmed' : 'Appointment Request Submitted'}
                  </h3>
                  <p className="text-secondary-500 mb-4">
                    Your {bookedStatus === 'confirmed' ? 'appointment' : 'request'} with {formatDoctorName(doctor?.full_name)} for{' '}
                    {selectedDate ? formatDate(`${selectedDate}T00:00:00`) : 'the selected date'} at{' '}
                    {selectedSlot ? formatTime(selectedSlot) : 'the selected time'} has been
                    {bookedStatus === 'confirmed' ? ' confirmed.' : ' received.'}
                  </p>
                  <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-800">
                    <Clock className="h-4 w-4" />
                    Status: {bookedStatus === 'confirmed' ? 'Confirmed' : 'Pending clinic confirmation'}
                  </div>
                  {bookedStatus !== 'confirmed' && (
                    <p className="text-sm text-secondary-500 mb-6">
                      The clinic will confirm your appointment. You can track updates in your
                      patient dashboard.
                    </p>
                  )}
                  <div className="flex gap-3 justify-center">
                    <Button size="lg" asChild>
                      <Link href="/dashboard/patient">View Dashboard</Link>
                    </Button>
                    <Button variant="outline" size="lg" asChild>
                      <Link href="/doctors">Book Another</Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </div>
    </div>
  )
}