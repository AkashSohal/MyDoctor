'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { DoctorCard } from '@/components/doctors/DoctorCard'
import { DoctorCardSkeleton } from '@/components/common/LoadingSkeleton'
import { ErrorState } from '@/components/common/ErrorState'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { Doctor } from '@/lib/types'
import { DISTANCE_FILTERS } from '@/lib/constants'
import { useDoctorCompare, toCompareDoctor } from '@/lib/hooks/useDoctorCompare'
import { geocodeLocation } from '@/lib/utils/geocode'
import { getSavedLocation, saveLocation, clearSavedLocation } from '@/lib/utils/location'
import { ArrowRight, Crosshair, Loader2, MapPin, RotateCcw, Stethoscope, X } from 'lucide-react'

interface NearbyDoctorsSpecialty {
  id: string
  name: string
}

interface NearbyDoctorsProps {
  specialties: NearbyDoctorsSpecialty[]
}

const FEE_FILTERS = [
  { value: '', label: 'Any fee' },
  { value: '500', label: 'Up to ₹500' },
  { value: '1000', label: 'Up to ₹1,000' },
  { value: '1500', label: 'Up to ₹1,500' },
  { value: '2000', label: 'Up to ₹2,000' },
]

const EXPERIENCE_FILTERS = [
  { value: '', label: 'Any experience' },
  { value: '5', label: '5+ years' },
  { value: '10', label: '10+ years' },
  { value: '15', label: '15+ years' },
]

interface Filters {
  specialty: string
  minExperience: string
  maxFee: string
  distanceKm: string
  availableToday: boolean
}

const EMPTY_FILTERS: Filters = {
  specialty: '',
  minExperience: '',
  maxFee: '',
  distanceKm: '',
  availableToday: false,
}

export function NearbyDoctors({ specialties }: NearbyDoctorsProps) {
  const router = useRouter()
  const { isSelected: isCompared, toggle: toggleCompare } = useDoctorCompare()
  const [filters, setFilters] = React.useState<Filters>(EMPTY_FILTERS)
  const [coords, setCoords] = React.useState<{ lat: number; lng: number } | null>(null)
  const [locationLabel, setLocationLabel] = React.useState<string | null>(null)
  const [locationInput, setLocationInput] = React.useState('')
  const [locating, setLocating] = React.useState(false)
  const [geocoding, setGeocoding] = React.useState(false)
  const [locationMessage, setLocationMessage] = React.useState<{
    text: string
    tone: 'neutral' | 'success' | 'warning'
  } | null>(null)
  const [doctors, setDoctors] = React.useState<Doctor[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const abortRef = React.useRef<AbortController | null>(null)
  const locationInputRef = React.useRef<HTMLInputElement | null>(null)

  React.useEffect(() => {
    const saved = getSavedLocation()
    if (saved) {
      setCoords({ lat: saved.latitude, lng: saved.longitude })
      setLocationLabel(saved.label)
    }
  }, [])

  const fetchDoctors = React.useCallback(async () => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    setLoading(true)
    setError(null)

    try {
      const params = new URLSearchParams({
        per_page: '4',
        sort_by: coords ? 'nearest' : 'best_match',
      })
      if (filters.specialty) params.set('specialty', filters.specialty)
      if (filters.minExperience) params.set('min_experience', filters.minExperience)
      if (filters.maxFee) params.set('max_fee', filters.maxFee)
      if (filters.availableToday) params.set('available_today', 'true')
      if (coords && filters.distanceKm) params.set('distance_km', filters.distanceKm)
      if (coords) {
        params.set('lat', coords.lat.toString())
        params.set('lng', coords.lng.toString())
      }

      const response = await fetch(`/api/doctors/search?${params.toString()}`, {
        signal: controller.signal,
      })

      if (!response.ok) {
        const body = await response.json().catch(() => ({}))
        throw new Error(body.error || 'We could not load doctors right now.')
      }

      const data = await response.json()
      setDoctors(Array.isArray(data.doctors) ? data.doctors : [])
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof Error ? err.message : 'We could not load doctors right now.')
    } finally {
      if (abortRef.current === controller) {
        setLoading(false)
      }
    }
  }, [filters, coords])

  React.useEffect(() => {
    fetchDoctors()
    return () => abortRef.current?.abort()
  }, [fetchDoctors])

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setLocationMessage({
        text: 'This browser does not support location sharing. Enter a city, area, or PIN code instead.',
        tone: 'warning',
      })
      locationInputRef.current?.focus()
      return
    }
    setLocating(true)
    setLocationMessage(null)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const next = { lat: position.coords.latitude, lng: position.coords.longitude }
        setCoords(next)
        setLocationLabel('Current location')
        setLocationInput('')
        saveLocation({
          latitude: next.lat,
          longitude: next.lng,
          label: 'Current location',
          source: 'gps',
        })
        setLocating(false)
        setLocationMessage({
          text: 'Showing nearest doctors for your current location.',
          tone: 'success',
        })
      },
      (err) => {
        setLocating(false)
        setLocationMessage({
          text:
            err.code === err.PERMISSION_DENIED
              ? 'Location permission denied. Enter a city, area, or PIN code to filter by distance.'
              : 'Could not detect your location. Enter a city, area, or PIN code to filter by distance.',
          tone: 'warning',
        })
        locationInputRef.current?.focus()
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    )
  }

  const handleManualLocation = async (event: React.FormEvent) => {
    event.preventDefault()
    const trimmed = locationInput.trim()
    if (trimmed.length < 2 || geocoding) return
    setGeocoding(true)
    setLocationMessage(null)
    const result = await geocodeLocation(trimmed)
    setGeocoding(false)
    if (!result) {
      setLocationMessage({
        text: `We couldn't find "${trimmed}". Try a city, area name, or PIN code (e.g. Bengaluru, 560076).`,
        tone: 'warning',
      })
      return
    }
    const label = result.label || trimmed
    setCoords({ lat: result.latitude, lng: result.longitude })
    setLocationLabel(label)
    setLocationInput('')
    saveLocation({
      latitude: result.latitude,
      longitude: result.longitude,
      label,
      source: 'manual',
    })
    setLocationMessage({
      text: `Showing nearest doctors near ${label}.`,
      tone: 'success',
    })
  }

  const handleClearLocation = () => {
    setCoords(null)
    setLocationLabel(null)
    setLocationMessage(null)
    setFilters((prev) => ({ ...prev, distanceKm: '' }))
    clearSavedLocation()
  }

  const handleDistanceChange = (value: string) => {
    setFilters((prev) => ({ ...prev, distanceKm: value }))
    if (value && !coords) {
      setLocationMessage({
        text: `Enter a city, area, or PIN code — or click "Use my location" — to filter within ${value} km.`,
        tone: 'warning',
      })
      locationInputRef.current?.focus()
    } else if (!value && locationMessage?.tone === 'warning') {
      setLocationMessage(null)
    }
  }

  const directoryHref = React.useMemo(() => {
    const params = new URLSearchParams()
    if (filters.specialty) params.set('specialty', filters.specialty)
    if (filters.minExperience) params.set('min_experience', filters.minExperience)
    if (filters.maxFee) params.set('max_fee', filters.maxFee)
    if (filters.availableToday) params.set('available_today', 'true')
    if (filters.distanceKm) params.set('distance_km', filters.distanceKm)
    if (coords) {
      params.set('lat', coords.lat.toString())
      params.set('lng', coords.lng.toString())
      params.set('sort_by', 'nearest')
      if (locationLabel) params.set('location', locationLabel)
    }
    const qs = params.toString()
    return qs ? `/doctors?${qs}` : '/doctors'
  }, [filters, coords, locationLabel])

  const hasActiveFilters =
    filters.specialty !== '' ||
    filters.minExperience !== '' ||
    filters.maxFee !== '' ||
    filters.distanceKm !== '' ||
    filters.availableToday

  return (
    <section className="section border-y border-secondary-200 bg-white">
      <div className="container">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="eyebrow">Directory</p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-secondary-900 sm:text-4xl">
              Find trusted doctors near you
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-secondary-600 sm:text-base">
              Live profiles from the MyDoctor directory with reviewed registration details,
              qualifications, consultation fees, and published schedules.
            </p>
          </div>
          <Link
            href={directoryHref}
            className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-primary-700 transition-colors duration-150 hover:text-primary-800"
          >
            View all doctors
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {/* Clean inline filter toolbar */}
        <div className="mb-6 border-y border-secondary-200 py-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Select
              aria-label="Filter by specialty"
              value={filters.specialty}
              onChange={(e) => setFilters((prev) => ({ ...prev, specialty: e.target.value }))}
            >
              <option value="">All specialties</option>
              {specialties.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>

            <Select
              aria-label="Filter by experience"
              value={filters.minExperience}
              onChange={(e) => setFilters((prev) => ({ ...prev, minExperience: e.target.value }))}
            >
              {EXPERIENCE_FILTERS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </Select>

            <Select
              aria-label="Filter by consultation fee"
              value={filters.maxFee}
              onChange={(e) => setFilters((prev) => ({ ...prev, maxFee: e.target.value }))}
            >
              {FEE_FILTERS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </Select>

            <Select
              aria-label="Filter by distance"
              value={filters.distanceKm}
              onChange={(e) => handleDistanceChange(e.target.value)}
            >
              <option value="">Any distance</option>
              {DISTANCE_FILTERS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </Select>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              <label className="flex cursor-pointer items-center gap-2 text-sm text-secondary-700">
                <input
                  type="checkbox"
                  checked={filters.availableToday}
                  onChange={(e) =>
                    setFilters((prev) => ({ ...prev, availableToday: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-secondary-300 text-primary-600 focus:ring-primary-600"
                />
                Available today
              </label>

              <button
                type="button"
                onClick={handleUseMyLocation}
                disabled={locating}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-primary-700 transition-colors duration-150 hover:text-primary-800 disabled:opacity-50"
              >
                {locating ? (
                  <RotateCcw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {coords ? 'Update my location' : 'Use my location'}
              </button>

              {coords && locationLabel ? (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-primary-200 bg-primary-50 px-2.5 py-1 text-xs font-medium text-primary-800">
                  <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="max-w-[180px] truncate">{locationLabel}</span>
                  <button
                    type="button"
                    onClick={handleClearLocation}
                    aria-label="Clear selected location"
                    className="ml-0.5 rounded p-0.5 text-primary-700 hover:bg-primary-100 hover:text-primary-900"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                </span>
              ) : (
                <form onSubmit={handleManualLocation} className="flex items-center gap-1.5">
                  <input
                    ref={locationInputRef}
                    type="text"
                    value={locationInput}
                    onChange={(e) => setLocationInput(e.target.value)}
                    placeholder="City, area, or PIN"
                    aria-label="Enter city, area, or PIN code for distance filter"
                    className="h-8 w-44 rounded-lg border border-secondary-300 bg-white px-2.5 text-xs text-secondary-900 placeholder:text-secondary-400 focus:border-primary-600 focus:outline-none focus:ring-2 focus:ring-primary-600/20"
                  />
                  <Button
                    type="submit"
                    size="sm"
                    variant="outline"
                    disabled={geocoding || locationInput.trim().length < 2}
                    className="h-8 px-2.5 text-xs"
                  >
                    {geocoding ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : 'Set'}
                  </Button>
                </form>
              )}
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setFilters(EMPTY_FILTERS)
                  if (locationMessage?.tone === 'warning') setLocationMessage(null)
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-secondary-600 transition-colors duration-150 hover:text-secondary-900"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset filters
              </button>
            )}
          </div>

          {locationMessage && (
            <p
              className={`mt-2 text-xs font-medium ${
                locationMessage.tone === 'warning'
                  ? 'text-amber-700'
                  : locationMessage.tone === 'success'
                    ? 'text-primary-700'
                    : 'text-secondary-500'
              }`}
              role="status"
            >
              {locationMessage.text}
            </p>
          )}
        </div>

        {loading && (
          <div className="grid gap-4 md:grid-cols-2">
            <DoctorCardSkeleton />
            <DoctorCardSkeleton />
          </div>
        )}

        {!loading && error && (
          <ErrorState
            title="We couldn't load doctors"
            message={error}
            onRetry={fetchDoctors}
          />
        )}

        {!loading && !error && doctors.length === 0 && (
          <div className="rounded-xl border border-secondary-200 bg-secondary-50 px-6 py-12 text-center">
            <span className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-lg border border-secondary-200 bg-white text-secondary-500">
              <Stethoscope className="h-5 w-5" aria-hidden="true" />
            </span>
            <h3 className="mt-4 font-display text-xl font-semibold text-secondary-900">
              {hasActiveFilters ? 'No doctors match these filters' : 'No doctor profiles listed yet'}
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-secondary-600">
              {hasActiveFilters
                ? 'Try clearing a filter, widening your radius, or browsing the full directory.'
                : 'Verified physicians appear here as soon as they join and complete profile setup.'}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              {hasActiveFilters && (
                <Button
                  variant="outline"
                  onClick={() => {
                    setFilters(EMPTY_FILTERS)
                    if (locationMessage?.tone === 'warning') setLocationMessage(null)
                  }}
                >
                  Reset filters
                </Button>
              )}
              <Button asChild>
                <Link href={directoryHref}>Open full directory</Link>
              </Button>
            </div>
          </div>
        )}

        {!loading && !error && doctors.length > 0 && (
          <>
            <div className="grid gap-4 md:grid-cols-2">
              {doctors.map((doctor) => (
                <div
                  key={doctor.id}
                  onPointerEnter={() => router.prefetch(`/doctors/${doctor.id}`)}
                >
                  <DoctorCard
                    doctor={doctor}
                    userLocation={coords}
                    onViewProfile={() => router.push(`/doctors/${doctor.id}`)}
                    onBookAppointment={() => router.push(`/appointments/new?doctor=${doctor.id}`)}
                    showCompare
                    compared={isCompared(doctor.id)}
                    onCompare={() => toggleCompare(toCompareDoctor(doctor))}
                  />
                </div>
              ))}
            </div>
            <div className="mt-8 flex justify-center">
              <Button size="lg" variant="outline" asChild>
                <Link href={directoryHref}>
                  See more doctors
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </>
        )}
      </div>
    </section>
  )
}
