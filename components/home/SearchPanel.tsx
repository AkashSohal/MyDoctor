'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { geocodeLocation } from '@/lib/utils/geocode'
import { saveLocation, clearSavedLocation } from '@/lib/utils/location'
import { cn } from '@/lib/utils'
import { Search, MapPin, Loader2, Crosshair, AlertCircle } from 'lucide-react'

export interface SearchPanelSpecialty {
  id: string
  name: string
}

interface SearchPanelProps {
  specialties: SearchPanelSpecialty[]
  className?: string
}

type GeoStatus = 'idle' | 'locating' | 'granted' | 'unavailable'

export function SearchPanel({ specialties, className }: SearchPanelProps) {
  const router = useRouter()
  const [locationText, setLocationText] = React.useState('')
  const [query, setQuery] = React.useState('')
  const [specialty, setSpecialty] = React.useState('')
  const [coordinates, setCoordinates] = React.useState<{ lat: number; lng: number } | null>(null)
  const [geoStatus, setGeoStatus] = React.useState<GeoStatus>('idle')
  const [geoMessage, setGeoMessage] = React.useState<string | null>(null)
  const [locationError, setLocationError] = React.useState<string | null>(null)
  const [submitting, setSubmitting] = React.useState(false)

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus('unavailable')
      setGeoMessage('This browser does not support location sharing. Enter a city, area, or PIN code instead.')
      return
    }

    setGeoStatus('locating')
    setGeoMessage(null)
    setLocationError(null)

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const nextCoords = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        }
        setCoordinates(nextCoords)
        saveLocation({
          latitude: nextCoords.lat,
          longitude: nextCoords.lng,
          label: 'Current location',
          source: 'gps',
        })
        setGeoStatus('granted')
        setGeoMessage('Using your current location')
        setLocationText('')
      },
      (error) => {
        setGeoStatus('unavailable')
        setCoordinates(null)
        if (error.code === error.PERMISSION_DENIED) {
          setGeoMessage('Location permission denied. Enter a city, area, or PIN code instead.')
        } else if (error.code === error.TIMEOUT) {
          setGeoMessage('Location request timed out. Try again or enter a location manually.')
        } else {
          setGeoMessage('Unable to determine your location. Enter a city, area, or PIN code instead.')
        }
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    )
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (submitting) return
    setSubmitting(true)
    setLocationError(null)

    try {
      let coords = coordinates

      let resolvedLabel = locationText.trim()

      if (resolvedLabel && !coords) {
        const result = await geocodeLocation(resolvedLabel)
        if (!result) {
          setLocationError(
            `We couldn't find "${resolvedLabel}". Try a PIN code, a different area name, or use My Location.`
          )
          setSubmitting(false)
          return
        }
        coords = { lat: result.latitude, lng: result.longitude }
        resolvedLabel = result.label || resolvedLabel
      }

      if (coords) {
        saveLocation({
          latitude: coords.lat,
          longitude: coords.lng,
          label: resolvedLabel || 'Current location',
          source: geoStatus === 'granted' && !resolvedLabel ? 'gps' : 'manual',
        })
      }

      const params = new URLSearchParams()
      const trimmedQuery = query.trim()
      if (trimmedQuery) params.set('q', trimmedQuery)
      if (specialty) params.set('specialty', specialty)
      if (resolvedLabel) params.set('location', resolvedLabel)
      if (coords) {
        params.set('lat', coords.lat.toString())
        params.set('lng', coords.lng.toString())
      }

      const qs = params.toString()
      router.push(`/doctors${qs ? `?${qs}` : ''}`)
    } catch {
      setLocationError('Something went wrong while preparing your search. Please try again.')
      setSubmitting(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={className}
      aria-label="Search for doctors"
      noValidate
    >
      <div className="rounded-xl border border-secondary-200 bg-secondary-50/90 p-3 sm:p-4">
        <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1.25fr_1.15fr_0.9fr_auto]">
          {/* Location */}
          <div>
            <label
              htmlFor="hero-location"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.08em] text-secondary-600"
            >
              Location
            </label>
            <div className="flex gap-1.5">
              <Input
                id="hero-location"
                type="text"
                value={locationText}
                onChange={(e) => {
                  const next = e.target.value
                  setLocationText(next)
                  setLocationError(null)
                  if (geoStatus !== 'idle') {
                    setGeoStatus('idle')
                    setGeoMessage(null)
                  }
                  setCoordinates(null)
                  if (!next.trim()) clearSavedLocation()
                }}
                placeholder="City, area, or PIN code"
                autoComplete="address-level2"
                leftIcon={<MapPin className="h-4 w-4 text-secondary-400" aria-hidden="true" />}
                className="h-11 bg-white"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={handleUseMyLocation}
                disabled={geoStatus === 'locating'}
                className={cn(
                  'h-11 w-11 shrink-0 bg-white',
                  geoStatus === 'granted'
                    ? 'border-primary-600 text-primary-700 bg-primary-50'
                    : 'text-secondary-700 hover:text-primary-700'
                )}
                title="Use my current location"
                aria-label="Use my current location"
              >
                {geoStatus === 'locating' ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Crosshair className="h-4 w-4" aria-hidden="true" />
                )}
              </Button>
            </div>
          </div>

          {/* Doctor or keyword */}
          <div>
            <label
              htmlFor="hero-doctor-search"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.08em] text-secondary-600"
            >
              Doctor or qualification
            </label>
            <Input
              id="hero-doctor-search"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Name, MBBS, or clinic"
              autoComplete="off"
              leftIcon={<Search className="h-4 w-4 text-secondary-400" aria-hidden="true" />}
              className="h-11 bg-white"
            />
          </div>

          {/* Specialty */}
          <div>
            <label
              htmlFor="hero-specialty"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.08em] text-secondary-600"
            >
              Specialty
            </label>
            <Select
              id="hero-specialty"
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              className="h-11 bg-white"
              aria-label="Select a specialty"
            >
              <option value="">All specialties</option>
              {specialties.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </div>

          {/* Submit */}
          <Button
            type="submit"
            size="lg"
            loading={submitting}
            className="h-11 w-full px-6 sm:col-span-2 lg:col-span-1 lg:w-auto"
          >
            {!submitting && <Search className="h-4 w-4" aria-hidden="true" />}
            Search Doctors
          </Button>
        </div>

        {(geoMessage || locationError) && (
          <div className="mt-2.5 space-y-1">
            {geoMessage && (
              <p
                className={`flex items-center gap-1.5 text-xs font-medium ${
                  geoStatus === 'granted' ? 'text-primary-700' : 'text-amber-700'
                }`}
                role="status"
              >
                {geoStatus !== 'granted' && (
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                {geoMessage}
              </p>
            )}
            {locationError && (
              <p className="flex items-center gap-1.5 text-xs font-medium text-red-700" role="alert">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {locationError}
              </p>
            )}
          </div>
        )}
      </div>
    </form>
  )
}
