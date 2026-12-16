import { haversineDistance } from '@/lib/utils'

export interface SavedLocation {
  latitude: number
  longitude: number
  label: string
  source: 'gps' | 'manual'
}

const STORAGE_KEY = 'mydoctor:selected-location'

export function isValidCoords(lat: unknown, lng: unknown): lat is number {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  )
}

export function parseCoords(rawLat: string | null, rawLng: string | null): { latitude: number; longitude: number } | null {
  if (rawLat === null || rawLng === null || rawLat.trim() === '' || rawLng.trim() === '') {
    return null
  }
  const lat = Number(rawLat)
  const lng = Number(rawLng)
  if (!isValidCoords(lat, lng)) return null
  return { latitude: lat, longitude: lng }
}

export function getSavedLocation(): SavedLocation | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<SavedLocation>
    if (!isValidCoords(parsed.latitude, parsed.longitude)) return null
    return {
      latitude: parsed.latitude,
      longitude: parsed.longitude as number,
      label: typeof parsed.label === 'string' && parsed.label.trim() ? parsed.label.trim().slice(0, 120) : 'Selected location',
      source: parsed.source === 'gps' ? 'gps' : 'manual',
    }
  } catch {
    return null
  }
}

export function saveLocation(location: SavedLocation): void {
  if (typeof window === 'undefined') return
  if (!isValidCoords(location.latitude, location.longitude)) return
  try {
    window.sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        latitude: location.latitude,
        longitude: location.longitude,
        label: location.label.trim().slice(0, 120) || 'Selected location',
        source: location.source,
      })
    )
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}

export function clearSavedLocation(): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // Ignore storage errors.
  }
}

interface CoordLike {
  id?: string
  latitude?: number | null
  longitude?: number | null
}

/**
 * Resolve the coordinates to use for a doctor:
 * 1. If filtering by a specific hospital_id and that hospital has coords, use it.
 * 2. Otherwise use the doctor's own primary clinic coordinates when present.
 * 3. Otherwise fall back to the nearest verified affiliated hospital (when a
 *    reference point is provided) or the first affiliated hospital with coords.
 */
export function resolveDoctorCoords(
  doctor: { latitude?: number | null; longitude?: number | null; hospitals?: CoordLike[] | null },
  options?: { refLat?: number; refLng?: number; hospitalId?: string | null }
): { latitude: number; longitude: number } | null {
  const hospitals = (doctor.hospitals ?? []).filter((h) => isValidCoords(h.latitude, h.longitude))

  if (options?.hospitalId) {
    const target = hospitals.find((h) => h.id === options.hospitalId)
    if (target) {
      return { latitude: target.latitude as number, longitude: target.longitude as number }
    }
  }

  if (isValidCoords(doctor.latitude, doctor.longitude)) {
    return { latitude: doctor.latitude, longitude: doctor.longitude as number }
  }

  if (hospitals.length === 0) return null

  if (options && isValidCoords(options.refLat, options.refLng)) {
    let best = hospitals[0]
    let bestDist = haversineDistance(
      options.refLat,
      options.refLng as number,
      best.latitude as number,
      best.longitude as number
    )
    for (let i = 1; i < hospitals.length; i++) {
      const h = hospitals[i]
      const dist = haversineDistance(
        options.refLat,
        options.refLng as number,
        h.latitude as number,
        h.longitude as number
      )
      if (dist < bestDist) {
        best = h
        bestDist = dist
      }
    }
    return { latitude: best.latitude as number, longitude: best.longitude as number }
  }

  return { latitude: hospitals[0].latitude as number, longitude: hospitals[0].longitude as number }
}

/** Format an Indian or international phone string for a `tel:` URI without duplicating `+91`. */
export function formatTelHref(raw?: string | null): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (!trimmed) return null
  if (trimmed.startsWith('+')) {
    const cleaned = '+' + trimmed.slice(1).replace(/\D/g, '')
    return cleaned.length > 4 ? `tel:${cleaned}` : null
  }
  const digits = trimmed.replace(/\D/g, '')
  if (digits.length < 7) return null
  if (digits.length === 10) return `tel:+91${digits}`
  if (digits.startsWith('0')) return `tel:${digits}`
  return `tel:+${digits}`
}
