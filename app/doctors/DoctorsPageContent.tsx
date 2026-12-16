'use client'

import * as React from 'react'
import dynamic from 'next/dynamic'
import { useSearchParams, useRouter } from 'next/navigation'
import { DoctorCard } from '@/components/doctors/DoctorCard'
import { DoctorFilters } from '@/components/doctors/DoctorFilters'
import { SortDropdown } from '@/components/doctors/SortDropdown'
import { SearchBar } from '@/components/common/SearchBar'
import { DoctorListSkeleton, MapSkeleton } from '@/components/common/LoadingSkeleton'
import { NoDoctorsFound } from '@/components/common/EmptyState'
import { ErrorState } from '@/components/common/ErrorState'
import { Button } from '@/components/ui/button'
import { useDoctorSearch } from '@/lib/hooks/useDoctorSearch'
import { useGeolocation } from '@/lib/hooks/useGeolocation'
import { useDoctorCompare, toCompareDoctor } from '@/lib/hooks/useDoctorCompare'
import { geocodeLocation } from '@/lib/utils/geocode'
import {
  clearSavedLocation,
  formatTelHref,
  getSavedLocation,
  isValidCoords,
  parseCoords,
  resolveDoctorCoords,
  saveLocation,
} from '@/lib/utils/location'
import { slugify } from '@/lib/utils'
import { MapPin, Filter, List, Map, X, Crosshair, Loader2, AlertCircle } from 'lucide-react'
import { SPECIALTIES } from '@/lib/constants'
import { Doctor, SearchFilters } from '@/lib/types'

const MapView = dynamic(
  () => import('@/components/map/MapView').then((mod) => mod.MapView),
  { ssr: false, loading: () => <MapSkeleton /> }
)

const DISTANCE_STEPS = [1, 2, 5, 10, 25, 50]

interface ActiveLocation {
  latitude: number
  longitude: number
  label: string
  source: 'gps' | 'manual'
}

function getNextDistanceStep(current?: number): number {
  const base = current ?? 5
  return DISTANCE_STEPS.find((step) => step > base) ?? 50
}

export function DoctorsPageContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const {
    latitude: geoLat,
    longitude: geoLng,
    error: geoError,
    getCurrentPosition,
    loading: locationLoading,
  } = useGeolocation()
  const { isSelected: isCompared, toggle: toggleCompare } = useDoctorCompare()

  const initialSort =
    (searchParams.get('sort_by') as SearchFilters['sort_by']) || 'best_match'
  const initialDistanceRaw = searchParams.get('distance_km') || searchParams.get('distance')
  const initialDistance = initialDistanceRaw ? Number.parseInt(initialDistanceRaw, 10) : NaN

  const initialRatingRaw = searchParams.get('min_rating')
  const initialRating = initialRatingRaw ? Number.parseFloat(initialRatingRaw) : NaN
  const initialExpRaw = searchParams.get('min_experience')
  const initialExp = initialExpRaw ? Number.parseInt(initialExpRaw, 10) : NaN
  const initialFeeRaw = searchParams.get('max_fee')
  const initialFee = initialFeeRaw ? Number.parseInt(initialFeeRaw, 10) : NaN

  const [viewMode, setViewMode] = React.useState<'list' | 'map'>('list')
  const [filtersOpen, setFiltersOpen] = React.useState(false)
  const [searchQuery, setSearchQuery] = React.useState(searchParams.get('q') || '')
  const [sortBy, setSortBy] = React.useState<SearchFilters['sort_by']>(initialSort)
  const [currentFilters, setCurrentFilters] = React.useState<SearchFilters>({
    specialty: searchParams.get('specialty') || undefined,
    distance_km: Number.isFinite(initialDistance) && initialDistance > 0 ? initialDistance : undefined,
    min_rating: Number.isFinite(initialRating) && initialRating >= 0 && initialRating <= 5 ? initialRating : undefined,
    min_experience: Number.isFinite(initialExp) && initialExp >= 0 ? initialExp : undefined,
    available_today: searchParams.get('available_today') === 'true',
    available_now: searchParams.get('available_now') === 'true',
    hospital_id: searchParams.get('hospital_id') || undefined,
    gender: searchParams.get('gender') || undefined,
    language: searchParams.get('language') || undefined,
    max_fee: Number.isFinite(initialFee) && initialFee >= 0 ? initialFee : undefined,
    sort_by: initialSort,
  })

  // Initialize active location from URL params (lat/lng/location) first.
  const [activeLocation, setActiveLocation] = React.useState<ActiveLocation | null>(() => {
    const parsed = parseCoords(searchParams.get('lat'), searchParams.get('lng'))
    if (!parsed) return null
    const rawLabel = searchParams.get('location')?.trim()
    return {
      latitude: parsed.latitude,
      longitude: parsed.longitude,
      label: rawLabel || 'Selected location',
      source: rawLabel ? 'manual' : 'gps',
    }
  })

  const [locationInput, setLocationInput] = React.useState('')
  const [geocoding, setGeocoding] = React.useState(false)
  const [locationError, setLocationError] = React.useState<string | null>(null)
  const [showLocationEditor, setShowLocationEditor] = React.useState(false)
  const locationInputRef = React.useRef<HTMLInputElement | null>(null)
  const requestedGpsRef = React.useRef(false)

  // Hydrate saved location from sessionStorage when URL didn't supply coordinates.
  React.useEffect(() => {
    const urlCoords = parseCoords(searchParams.get('lat'), searchParams.get('lng'))
    if (urlCoords) return
    const saved = getSavedLocation()
    if (saved) {
      setActiveLocation(saved)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Sync URL filter state without triggering an RSC roundtrip.
  const syncUrlParams = React.useCallback((mutate: (params: URLSearchParams) => void) => {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    mutate(params)
    params.set('page', '1')
    const query = params.toString()
    window.history.replaceState(null, '', query ? `/doctors?${query}` : '/doctors')
  }, [])

  const applyLocation = React.useCallback(
    (next: ActiveLocation | null) => {
      setActiveLocation(next)
      setLocationError(null)
      setShowLocationEditor(false)
      setLocationInput('')
      if (next) {
        saveLocation(next)
        syncUrlParams((params) => {
          params.set('lat', next.latitude.toString())
          params.set('lng', next.longitude.toString())
          if (next.label) params.set('location', next.label)
          else params.delete('location')
        })
      } else {
        clearSavedLocation()
        syncUrlParams((params) => {
          params.delete('lat')
          params.delete('lng')
          params.delete('location')
        })
      }
    },
    [syncUrlParams]
  )

  // Apply fresh GPS coordinates only after an explicit user request.
  React.useEffect(() => {
    if (!requestedGpsRef.current) return
    if (isValidCoords(geoLat, geoLng)) {
      requestedGpsRef.current = false
      applyLocation({
        latitude: geoLat,
        longitude: geoLng as number,
        label: 'Current location',
        source: 'gps',
      })
    }
  }, [geoLat, geoLng, applyLocation])

  // Surface browser geolocation errors cleanly so the user can enter a city/PIN instead.
  React.useEffect(() => {
    if (!requestedGpsRef.current || !geoError) return
    requestedGpsRef.current = false
    if (geoError.code === geoError.PERMISSION_DENIED) {
      setLocationError('Location permission denied. Enter a city, area, or PIN code instead.')
    } else if (geoError.code === geoError.TIMEOUT) {
      setLocationError('Location request timed out. Enter a city, area, or PIN code instead.')
    } else {
      setLocationError('Could not detect your location. Enter a city, area, or PIN code instead.')
    }
    setShowLocationEditor(true)
    setTimeout(() => locationInputRef.current?.focus(), 0)
  }, [geoError])

  const location = React.useMemo(
    () =>
      activeLocation
        ? { latitude: activeLocation.latitude, longitude: activeLocation.longitude }
        : null,
    [activeLocation]
  )

  const {
    doctors,
    totalCount,
    loading,
    error,
    hasMore,
    locationRequired,
    loadMore,
    updateFilters,
    setFilters: setSearchFilters,
    setSearch,
    searchDoctors,
  } = useDoctorSearch({
    initialFilters: currentFilters,
    initialQuery: searchParams.get('q') || '',
    location,
    autoSearch: true,
  })

  const [hospitals, setHospitals] = React.useState<Array<{ id: string; name: string }>>([])
  const [specialties, setSpecialties] = React.useState<Array<{ id: string; name: string }>>(
    SPECIALTIES.map((s) => ({ id: s.id, name: s.name }))
  )

  React.useEffect(() => {
    const fetchDirectoryOptions = async () => {
      const { createClient } = await import('@/utils/supabase/client')
      const supabase = createClient()
      const [hospitalsRes, specialtiesRes] = await Promise.all([
        supabase
          .from('hospitals')
          .select('id, name')
          .eq('verification_status', 'verified')
          .eq('is_active', true)
          .order('name'),
        supabase.from('specialties').select('id, name').order('name'),
      ])
      if (hospitalsRes.data) setHospitals(hospitalsRes.data)
      if (specialtiesRes.data && specialtiesRes.data.length > 0) {
        const liveSpecialties = specialtiesRes.data
        setSpecialties(liveSpecialties)
        // Normalize slug/name specialty query params to the live specialty UUID
        // so the dropdown and active filter chip show the real specialty name.
        setCurrentFilters((prev) => {
          if (!prev.specialty) return prev
          const matched = liveSpecialties.find(
            (s) =>
              s.id === prev.specialty ||
              slugify(s.name) === slugify(prev.specialty!) ||
              s.name.toLowerCase() === prev.specialty!.toLowerCase()
          )
          if (!matched || matched.id === prev.specialty) return prev
          return { ...prev, specialty: matched.id }
        })
      }
    }
    fetchDirectoryOptions()
  }, [])

  const resolvedSpecialtyName = React.useMemo(() => {
    if (!currentFilters.specialty) return undefined
    const matched = specialties.find(
      (s) =>
        s.id === currentFilters.specialty ||
        slugify(s.name) === slugify(currentFilters.specialty!)
    )
    return matched?.name || currentFilters.specialty
  }, [currentFilters.specialty, specialties])

  const activeFilterCount = Object.entries(currentFilters).filter(
    ([key, v]) => key !== 'sort_by' && v !== undefined && v !== null && v !== '' && v !== false
  ).length
  const hasActiveFilters = activeFilterCount > 0

  const handleSearch = (overrideQuery?: string) => {
    const next = (overrideQuery !== undefined ? overrideQuery : searchQuery).trim()
    setSearchQuery(next)
    setSearch(next)
    syncUrlParams((params) => {
      if (next) params.set('q', next)
      else params.delete('q')
    })
  }

  const handleFilterChange = (newFilters: SearchFilters) => {
    const nextSort = newFilters.sort_by || sortBy || 'best_match'
    const normalized: SearchFilters = { ...newFilters, sort_by: nextSort }
    setSortBy(nextSort)
    setCurrentFilters(normalized)
    setSearchFilters(normalized)
    syncUrlParams((params) => {
      params.delete('distance')
      Object.entries(normalized).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '' && value !== false) {
          params.set(key, value.toString())
        } else {
          params.delete(key)
        }
      })
    })
    if ((normalized.distance_km || nextSort === 'nearest') && !location) {
      setShowLocationEditor(true)
    }
  }

  const handleClearFilters = (alsoClearQuery = false) => {
    const reset: SearchFilters = { sort_by: sortBy || 'best_match' }
    setCurrentFilters(reset)
    setSearchFilters(reset)
    if (alsoClearQuery) {
      setSearchQuery('')
      setSearch('')
    }
    syncUrlParams((params) => {
      if (alsoClearQuery) params.delete('q')
      params.delete('specialty')
      params.delete('distance')
      params.delete('distance_km')
      params.delete('min_rating')
      params.delete('min_experience')
      params.delete('available_today')
      params.delete('available_now')
      params.delete('hospital_id')
      params.delete('gender')
      params.delete('language')
      params.delete('max_fee')
    })
  }

  const handleSortChange = (value: SearchFilters['sort_by']) => {
    const nextSort = value || 'best_match'
    setSortBy(nextSort)
    setCurrentFilters((prev) => ({ ...prev, sort_by: nextSort }))
    updateFilters({ sort_by: nextSort })
    syncUrlParams((params) => params.set('sort_by', nextSort))
    if (nextSort === 'nearest' && !location) {
      setShowLocationEditor(true)
    }
  }

  const handleRetry = () => {
    searchDoctors(1, false, true)
  }

  const handlePrefetchDoctor = (doctorId: string) => {
    router.prefetch(`/doctors/${doctorId}`)
  }

  const handleLocationClick = () => {
    setLocationError(null)
    requestedGpsRef.current = true
    getCurrentPosition()
  }

  const handleManualLocationSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    const trimmed = locationInput.trim()
    if (trimmed.length < 2 || geocoding) return
    setGeocoding(true)
    setLocationError(null)
    const result = await geocodeLocation(trimmed)
    setGeocoding(false)
    if (!result) {
      setLocationError(
        `We couldn't find "${trimmed}". Try a city, area name, or PIN code (e.g. Bengaluru, 560076).`
      )
      return
    }
    applyLocation({
      latitude: result.latitude,
      longitude: result.longitude,
      label: result.label || trimmed,
      source: 'manual',
    })
  }

  const handleOpenDirections = (doctor: Doctor) => {
    const coords = resolveDoctorCoords(doctor, {
      refLat: location?.latitude,
      refLng: location?.longitude,
      hospitalId: currentFilters.hospital_id,
    })
    if (!coords) return
    const link = document.createElement('a')
    link.href = `https://www.google.com/maps/dir/?api=1&destination=${coords.latitude},${coords.longitude}`
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
    document.body.appendChild(link)
    link.click()
    link.remove()
  }

  const needsLocationPrompt =
    !location && (locationRequired || Boolean(currentFilters.distance_km) || sortBy === 'nearest')

  return (
    <div className="min-h-screen bg-secondary-50">
      {/* Page Header */}
      <div className="z-30 border-b border-secondary-200 bg-white lg:sticky lg:top-16">
        <div className="container py-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0 lg:max-w-[36%] lg:shrink-0">
              <h1 className="truncate font-display text-2xl font-semibold tracking-tight text-secondary-900 sm:text-3xl">
                {searchQuery ? `Results for "${searchQuery}"` : 'Find doctors near you'}
              </h1>
              <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-secondary-500 sm:text-sm">
                <span className="tabular-nums">
                  {totalCount.toLocaleString('en-IN')} {totalCount === 1 ? 'doctor' : 'doctors'} found
                </span>
                <span className="text-secondary-300" aria-hidden="true">·</span>
                {activeLocation ? (
                  <span className="inline-flex items-center gap-1 text-primary-700">
                    <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="max-w-[180px] truncate">{activeLocation.label}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setShowLocationEditor((prev) => !prev)
                        setTimeout(() => locationInputRef.current?.focus(), 0)
                      }}
                      className="ml-1 text-xs underline underline-offset-2 hover:text-primary-900"
                    >
                      Change
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        applyLocation(null)
                        if (currentFilters.distance_km) {
                          handleFilterChange({ ...currentFilters, distance_km: undefined })
                        }
                      }}
                      aria-label="Clear location"
                      className="rounded p-0.5 hover:bg-primary-50 hover:text-primary-900"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setShowLocationEditor((prev) => !prev)
                      setTimeout(() => locationInputRef.current?.focus(), 0)
                    }}
                    className="inline-flex items-center gap-1 text-primary-700 hover:text-primary-800 hover:underline underline-offset-2"
                  >
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    Set location
                  </button>
                )}
              </p>
            </div>

            <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-end">
              <SearchBar
                value={searchQuery}
                onChange={setSearchQuery}
                onSearch={handleSearch}
                location={location}
                onUseLocation={handleLocationClick}
                loading={locationLoading}
                compact
                className="sm:max-w-sm lg:max-w-md"
              />

              <div className="flex flex-wrap items-center gap-2">
                <SortDropdown value={sortBy} onChange={handleSortChange} />

                <div
                  className="inline-flex h-10 items-center rounded-lg border border-secondary-200 bg-secondary-100/80 p-0.5"
                  role="group"
                  aria-label="Results view"
                >
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    aria-label="List view"
                    aria-pressed={viewMode === 'list'}
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors duration-150 ${
                      viewMode === 'list'
                        ? 'bg-white text-secondary-900 shadow-card'
                        : 'text-secondary-500 hover:text-secondary-900'
                    }`}
                  >
                    <List className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('map')}
                    aria-label="Map view"
                    aria-pressed={viewMode === 'map'}
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors duration-150 ${
                      viewMode === 'map'
                        ? 'bg-white text-secondary-900 shadow-card'
                        : 'text-secondary-500 hover:text-secondary-900'
                    }`}
                  >
                    <Map className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <Button
                  variant={filtersOpen ? 'default' : 'outline'}
                  onClick={() => setFiltersOpen(!filtersOpen)}
                  className="h-10"
                >
                  <Filter className="h-4 w-4" aria-hidden="true" />
                  <span>Filters</span>
                  {hasActiveFilters && (
                    <span className="tabular-nums text-xs opacity-90">
                      ({activeFilterCount})
                    </span>
                  )}
                </Button>
              </div>
            </div>
          </div>

          {(showLocationEditor || locationError) && (
            <div className="mt-3 flex flex-col gap-2 border-t border-secondary-100 pt-3 sm:flex-row sm:items-center">
              <form
                onSubmit={handleManualLocationSubmit}
                className="flex flex-1 flex-wrap items-center gap-2 sm:max-w-md"
              >
                <div className="relative flex-1 min-w-[180px]">
                  <MapPin
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-secondary-400"
                    aria-hidden="true"
                  />
                  <input
                    ref={locationInputRef}
                    type="text"
                    value={locationInput}
                    onChange={(e) => {
                      setLocationInput(e.target.value)
                      setLocationError(null)
                    }}
                    placeholder="Enter city, area, or PIN code"
                    aria-label="Enter city, area, or PIN code"
                    className="h-9 w-full rounded-lg border border-secondary-300 bg-white pl-9 pr-3 text-sm text-secondary-900 placeholder:text-secondary-400 focus:border-primary-600 focus:outline-none focus:ring-2 focus:ring-primary-600/20"
                  />
                </div>
                <Button
                  type="submit"
                  size="sm"
                  disabled={geocoding || locationInput.trim().length < 2}
                  className="h-9"
                >
                  {geocoding ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    'Set location'
                  )}
                </Button>
              </form>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleLocationClick}
                disabled={locationLoading}
                className="h-9 gap-1.5 self-start sm:self-auto"
              >
                {locationLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Use my location
              </Button>
              {locationError && (
                <p
                  role="alert"
                  className="flex items-center gap-1.5 text-xs font-medium text-amber-700"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {locationError}
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Filters Panel */}
      {filtersOpen && (
        <div className="fixed inset-0 z-[60] lg:static lg:z-auto">
          {/* Mobile backdrop */}
          <div
            className="absolute inset-0 bg-secondary-900/40 backdrop-blur-sm lg:hidden"
            onClick={() => setFiltersOpen(false)}
            aria-hidden="true"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Doctor filters"
            className="absolute inset-x-0 bottom-0 top-16 flex flex-col overflow-hidden bg-white shadow-2xl animate-slide-up lg:static lg:inset-auto lg:overflow-visible lg:shadow-none lg:animate-none"
          >
            {/* Mobile sheet header */}
            <div className="flex items-center justify-between gap-3 border-b border-secondary-200 px-4 py-3 lg:hidden">
              <h2 className="text-base font-semibold text-secondary-900">Filter doctors</h2>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setFiltersOpen(false)}
                aria-label="Close filters"
                className="shrink-0 rounded-xl"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>

            {/* Scrollable filter body */}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain lg:flex-none lg:overflow-visible">
              <DoctorFilters
                filters={currentFilters}
                onFiltersChange={handleFilterChange}
                onClearFilters={() => handleClearFilters(false)}
                specialties={specialties}
                hospitals={hospitals}
                hasActiveFilters={hasActiveFilters}
                hasLocation={Boolean(location)}
                onRequestLocation={() => {
                  setFiltersOpen(false)
                  setShowLocationEditor(true)
                  handleLocationClick()
                }}
              />
            </div>

            {/* Mobile action bar — stays above fixed navigation / safe areas */}
            <div className="border-t border-secondary-200 bg-white px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 lg:hidden">
              <Button className="w-full" onClick={() => setFiltersOpen(false)}>
                Show Results
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Results */}
      <div className="container py-6">
        {needsLocationPrompt && (
          <div
            role="status"
            className="mb-4 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <span>
                {currentFilters.distance_km
                  ? `Showing all matching doctors until you set a location to filter within ${currentFilters.distance_km} km.`
                  : 'Set a city, area, PIN code, or share your location to sort by nearest.'}
              </span>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setShowLocationEditor(true)
                  setTimeout(() => locationInputRef.current?.focus(), 0)
                }}
                className="bg-white"
              >
                Enter city / PIN
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleLocationClick}
                disabled={locationLoading}
                className="gap-1.5"
              >
                <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                Use my location
              </Button>
            </div>
          </div>
        )}

        {viewMode === 'map' ? (
          <div className="h-[600px] overflow-hidden rounded-xl border border-secondary-200">
            {loading && doctors.length === 0 ? (
              <MapSkeleton />
            ) : error ? (
              <ErrorState
                title="Failed to load map"
                message={error}
                onRetry={handleRetry}
              />
            ) : (
              <MapView
                doctors={doctors}
                userLocation={
                  location ? { lat: location.latitude, lng: location.longitude } : null
                }
                onDoctorClick={(doctor) => router.push(`/doctors/${doctor.id}`)}
                onHospitalClick={(hospitalId) => router.push(`/hospitals/${hospitalId}`)}
                onGetDirections={handleOpenDirections}
                height="600px"
                className="rounded-none border-0"
              />
            )}
          </div>
        ) : (
          <>
            {loading && doctors.length === 0 && <DoctorListSkeleton count={5} />}

            {error && !loading && (
              <ErrorState
                title="Failed to load doctors"
                message={error}
                onRetry={handleRetry}
              />
            )}

            {!loading && !error && doctors.length === 0 && (
              <NoDoctorsFound
                onIncreaseDistance={() =>
                  handleFilterChange({
                    ...currentFilters,
                    distance_km: getNextDistanceStep(currentFilters.distance_km),
                  })
                }
                onRemoveFilters={() => handleClearFilters(true)}
                onChangeSpecialty={() => router.push('/specialties')}
                onChangeLocation={() => {
                  setShowLocationEditor(true)
                  setTimeout(() => locationInputRef.current?.focus(), 0)
                }}
                filters={{
                  specialty: resolvedSpecialtyName,
                  distance_km: location ? currentFilters.distance_km : undefined,
                }}
              />
            )}

            {!error && doctors.length > 0 && (
              <>
                <div className="space-y-4" role="list" aria-label="Doctors">
                  {doctors.map((doctor) => {
                    const coords = resolveDoctorCoords(doctor, {
                      refLat: location?.latitude,
                      refLng: location?.longitude,
                      hospitalId: currentFilters.hospital_id,
                    })
                    const telHref = formatTelHref(doctor.hospitals?.[0]?.phone)
                    return (
                      <div
                        key={doctor.id}
                        onPointerEnter={() => handlePrefetchDoctor(doctor.id)}
                        onFocus={() => handlePrefetchDoctor(doctor.id)}
                      >
                        <DoctorCard
                          doctor={doctor}
                          userLocation={location}
                          onViewProfile={() => router.push(`/doctors/${doctor.id}`)}
                          onViewAvailability={() =>
                            router.push(`/doctors/${doctor.id}?tab=availability`)
                          }
                          onGetDirections={
                            coords ? () => handleOpenDirections(doctor) : undefined
                          }
                          onCall={
                            telHref
                              ? () => {
                                  window.location.href = telHref
                                }
                              : undefined
                          }
                          onBookAppointment={() =>
                            router.push(`/appointments/new?doctor=${doctor.id}`)
                          }
                          showCompare
                          compared={isCompared(doctor.id)}
                          onCompare={() => toggleCompare(toCompareDoctor(doctor))}
                        />
                      </div>
                    )
                  })}
                </div>

                {hasMore && (
                  <div className="mt-8 text-center">
                    <button
                      type="button"
                      onClick={loadMore}
                      disabled={loading}
                      className="mx-auto flex items-center justify-center gap-2 px-6 py-3 font-medium text-secondary-600 hover:text-secondary-900 disabled:opacity-50"
                    >
                      {loading ? 'Loading...' : 'Load More Doctors'}
                    </button>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>
    </div>
  )
}