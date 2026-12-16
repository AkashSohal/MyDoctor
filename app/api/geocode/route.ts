import { NextRequest, NextResponse } from 'next/server'
import { createPublicClient } from '@/utils/supabase/public'
import { isValidCoords } from '@/lib/utils/location'

export const dynamic = 'force-dynamic'

const NOMINATIM_ORIGIN = 'https://nominatim.openstreetmap.org/search'
const TIMEOUT_MS = 6000
const CACHE_TTL_MS = 10 * 60_000
const MAX_CACHE_ENTRIES = 200

interface CachedGeocode {
  value: { latitude: number; longitude: number; label: string } | null
  at: number
}

const geocodeCache = new Map<string, CachedGeocode>()

function setCache(key: string, value: CachedGeocode['value']) {
  if (geocodeCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = geocodeCache.keys().next().value
    if (oldestKey !== undefined) geocodeCache.delete(oldestKey)
  }
  geocodeCache.set(key, { value, at: Date.now() })
}

async function queryNominatim(q: string, countryCodes?: string) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const params = new URLSearchParams({
      q,
      format: 'jsonv2',
      limit: '1',
      addressdetails: '0',
    })
    if (countryCodes) params.set('countrycodes', countryCodes)

    const response = await fetch(`${NOMINATIM_ORIGIN}?${params.toString()}`, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'MyDoctorDirectory/1.0 (location-search)',
      },
      cache: 'no-store',
    })
    if (!response.ok) return null
    const results = (await response.json()) as Array<{
      lat?: string
      lon?: string
      display_name?: string
    }>
    const first = Array.isArray(results) ? results[0] : null
    if (!first) return null
    const lat = Number(first.lat)
    const lng = Number(first.lon)
    if (!isValidCoords(lat, lng)) return null
    const shortLabel =
      typeof first.display_name === 'string' && first.display_name.trim()
        ? first.display_name
            .split(',')
            .map((part) => part.trim())
            .filter(Boolean)
            .slice(0, 2)
            .join(', ')
        : q
    return { latitude: lat, longitude: lng, label: shortLabel }
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

async function queryHospitalLocation(q: string) {
  const sanitized = q.replace(/[,(){}"'\\%_]/g, ' ').trim().slice(0, 80)
  if (sanitized.length < 3) return null
  try {
    const supabase = createPublicClient()
    const { data, error } = await supabase
      .from('hospitals')
      .select('name, address, latitude, longitude')
      .eq('verification_status', 'verified')
      .neq('is_active', false)
      .not('latitude', 'is', null)
      .not('longitude', 'is', null)
      .or(`name.ilike.%${sanitized}%,address.ilike.%${sanitized}%`)
      .limit(1)
    if (error || !data || data.length === 0) return null
    const row = data[0] as { name?: string; address?: string; latitude?: number; longitude?: number }
    if (!isValidCoords(row.latitude, row.longitude)) return null
    return {
      latitude: row.latitude,
      longitude: row.longitude as number,
      label: row.name || sanitized,
    }
  } catch {
    return null
  }
}

export async function GET(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get('q') || ''
  const cleaned = raw.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120)

  if (cleaned.length < 2) {
    return NextResponse.json({ error: 'Enter at least 2 characters for a location.' }, { status: 400 })
  }

  const cacheKey = cleaned.toLowerCase()
  const cached = geocodeCache.get(cacheKey)
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return NextResponse.json(
      { result: cached.value },
      { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } }
    )
  }

  // Prefer Nominatim (scoped to India first, then global) so city/area/PIN
  // searches resolve accurately. Fall back to matching verified hospital names
  // when a user enters a facility name or Nominatim returns no match.
  let result = await queryNominatim(cleaned, 'in')
  if (!result) {
    result = await queryHospitalLocation(cleaned)
  }
  if (!result) {
    result = await queryNominatim(cleaned)
  }

  setCache(cacheKey, result)

  return NextResponse.json(
    { result },
    { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } }
  )
}
