'use client'

import * as React from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { DoctorCard } from '@/components/doctors/DoctorCard'
import { DoctorFilters } from '@/components/doctors/DoctorFilters'
import { SortDropdown } from '@/components/doctors/SortDropdown'
import { SearchBar } from '@/components/common/SearchBar'
import { Pagination } from '@/components/common/Pagination'
import { DoctorListSkeleton, MapSkeleton } from '@/components/common/LoadingSkeleton'
import { EmptyState, NoDoctorsFound } from '@/components/common/EmptyState'
import { ErrorState } from '@/components/common/ErrorState'
import { Button } from '@/components/ui/button'
import { useDoctorSearch } from '@/lib/hooks/useDoctorSearch'
import { useGeolocation } from '@/lib/hooks/useGeolocation'
import { useDoctorCompare, toCompareDoctor } from '@/lib/hooks/useDoctorCompare'
import { MapPin, Filter, List, Map, ChevronDown, X } from 'lucide-react'
import { SPECIALTIES } from '@/lib/constants'
import { SearchFilters } from '@/lib/types'
import { useState, useEffect } from 'react'

export function DoctorsPageContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const { latitude, longitude, getCurrentPosition, loading: locationLoading } = useGeolocation()
  const { isSelected: isCompared, toggle: toggleCompare } = useDoctorCompare()

  const [viewMode, setViewMode] = useState<'list' | 'map'>('list')
  const [filtersOpen, setFiltersOpen] = React.useState(false)
  const [searchQuery, setSearchQuery] = React.useState(searchParams.get('q') || '')
  const [sortBy, setSortBy] = React.useState<SearchFilters['sort_by']>(searchParams.get('sort_by') as SearchFilters['sort_by'] || 'best_match')
  const [currentFilters, setCurrentFilters] = React.useState<SearchFilters>({
    specialty: searchParams.get('specialty') || undefined,
    distance_km: (searchParams.get('distance_km') || searchParams.get('distance'))
      ? parseInt(searchParams.get('distance_km') || searchParams.get('distance')!)
      : undefined,
    min_rating: searchParams.get('min_rating') ? parseFloat(searchParams.get('min_rating')!) : undefined,
    min_experience: searchParams.get('min_experience') ? parseInt(searchParams.get('min_experience')!) : undefined,
    available_today: searchParams.get('available_today') === 'true',
    available_now: searchParams.get('available_now') === 'true',
    hospital_id: searchParams.get('hospital_id') || undefined,
    gender: searchParams.get('gender') || undefined,
    language: searchParams.get('language') || undefined,
    max_fee: searchParams.get('max_fee') ? parseInt(searchParams.get('max_fee')!) : undefined,
    sort_by: sortBy as SearchFilters['sort_by'],
  })

  const location = latitude && longitude ? { latitude, longitude } : null

  const { doctors, totalCount, loading, error, hasMore, page, loadMore, updateFilters, clearFilters, setSearch, searchDoctors } = useDoctorSearch({
    initialFilters: currentFilters,
    initialQuery: searchParams.get('q') || '',
    location,
    autoSearch: true,
  })

  const [hospitals, setHospitals] = React.useState<Array<{ id: string; name: string }>>([])

  React.useEffect(() => {
    const fetchHospitals = async () => {
      const { createClient } = await import('@/utils/supabase/client')
      const supabase = createClient()
      const { data } = await supabase
        .from('hospitals')
        .select('id, name')
        .eq('verification_status', 'verified')
        .eq('is_active', true)
        .order('name')
      if (data) setHospitals(data)
    }
    fetchHospitals()
  }, [])

  const activeFilterCount = Object.entries(currentFilters).filter(
    ([key, v]) => key !== 'sort_by' && v !== undefined && v !== null && v !== '' && v !== false
  ).length
  const hasActiveFilters = activeFilterCount > 0

  // Sync filter state to the URL without triggering an RSC/navigation
  // roundtrip — keeps filter interaction instant while preserving deep links.
  const syncUrlParams = React.useCallback((mutate: (params: URLSearchParams) => void) => {
    const params = new URLSearchParams(window.location.search)
    mutate(params)
    params.set('page', '1')
    const query = params.toString()
    window.history.replaceState(null, '', query ? `/doctors?${query}` : '/doctors')
  }, [])

  const handleSearch = (query: string) => {
    setSearchQuery(query)
    setSearch(query)
    syncUrlParams(params => params.set('q', query))
  }

  const handleFilterChange = (newFilters: SearchFilters) => {
    setCurrentFilters(newFilters)
    updateFilters(newFilters)
    syncUrlParams(params => {
      Object.entries(newFilters).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '' && value !== false) {
          params.set(key, value.toString())
        } else {
          params.delete(key)
        }
      })
    })
  }

  const handleClearFilters = () => {
    clearFilters()
    syncUrlParams(params => {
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
    setSortBy(value)
    updateFilters({ sort_by: value })
    syncUrlParams(params => params.set('sort_by', value || 'best_match'))
  }

  const handleRetry = () => {
    searchDoctors(1, false, true)
  }

  const handlePrefetchDoctor = (doctorId: string) => {
    router.prefetch(`/doctors/${doctorId}`)
  }

  const handleLocationClick = () => {
    if (!location) {
      getCurrentPosition()
    }
  }

  const handleSearchClick = () => {
    handleSearch(searchQuery)
  }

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
              <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs font-medium text-secondary-500 sm:text-sm">
                <span className="tabular-nums">
                  {totalCount.toLocaleString('en-IN')} {totalCount === 1 ? 'doctor' : 'doctors'} found
                </span>
                {location && (
                  <>
                    <span className="text-secondary-300" aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-primary-700">
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      Near you
                    </span>
                  </>
                )}
              </p>
            </div>

            <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-end">
              <SearchBar
                value={searchQuery}
                onChange={setSearchQuery}
                onSearch={handleSearchClick}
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
                onClearFilters={handleClearFilters}
                specialties={SPECIALTIES.map(s => ({ id: s.id, name: s.name }))}
                hospitals={hospitals}
                hasActiveFilters={hasActiveFilters}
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
        {viewMode === 'map' ? (
          <div className="h-[600px] rounded-xl overflow-hidden border border-secondary-200">
            {loading ? (
              <MapSkeleton />
            ) : error ? (
              <ErrorState
                title="Failed to load map"
                message={error}
                onRetry={handleRetry}
              />
            ) : (
              <div className="h-full">
                {/* MapView would go here */}
                <div className="h-full flex items-center justify-center bg-secondary-100">
                  <p className="text-secondary-500">Map view coming soon</p>
                </div>
              </div>
            )}
          </div>
        ) : (
          <>
            {loading && <DoctorListSkeleton count={5} />}
            
            {error && !loading && (
              <ErrorState
                title="Failed to load doctors"
                message={error}
                onRetry={handleRetry}
              />
            )}
            
            {!loading && !error && doctors.length === 0 && (
              <NoDoctorsFound
                onIncreaseDistance={() => handleFilterChange({ ...currentFilters, distance_km: (currentFilters.distance_km || 5) + 5 })}
                onRemoveFilters={handleClearFilters}
                onChangeSpecialty={() => router.push('/specialties')}
                onChangeLocation={handleLocationClick}
                filters={{ specialty: currentFilters.specialty, distance_km: currentFilters.distance_km }}
              />
            )}
            
            {!loading && !error && doctors.length > 0 && (
              <>
                <div className="space-y-4" role="list" aria-label="Doctors">
                  {doctors.map((doctor) => (
                    <div
                      key={doctor.id}
                      onPointerEnter={() => handlePrefetchDoctor(doctor.id)}
                      onFocus={() => handlePrefetchDoctor(doctor.id)}
                    >
                      <DoctorCard
                        doctor={doctor}
                        userLocation={location}
                        onViewProfile={() => router.push(`/doctors/${doctor.id}`)}
                        onViewAvailability={() => router.push(`/doctors/${doctor.id}?tab=availability`)}
                        onGetDirections={() => window.open(`https://maps.google.com/?daddr=${doctor.latitude},${doctor.longitude}`, '_blank')}
                        onCall={() => window.open(`tel:+91${doctor.hospitals?.[0]?.phone || ''}`, '_self')}
                        onBookAppointment={() => router.push(`/appointments/new?doctor=${doctor.id}`)}
                        showCompare
                        compared={isCompared(doctor.id)}
                        onCompare={() => toggleCompare(toCompareDoctor(doctor))}
                      />
                    </div>
                  ))}
                </div>

                {hasMore && (
                  <div className="mt-8 text-center">
                    <button
                      onClick={loadMore}
                      disabled={loading}
                      className="px-6 py-3 text-secondary-600 hover:text-secondary-900 font-medium flex items-center justify-center gap-2 mx-auto"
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