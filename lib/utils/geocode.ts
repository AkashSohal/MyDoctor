export interface GeocodeResult {
  latitude: number
  longitude: number
  label: string
}

const TIMEOUT_MS = 8000

/**
 * Geocode a free-text location ("Bengaluru", "560076", "Indiranagar, Bengaluru")
 * via our server-side /api/geocode route (which adds a proper User-Agent header,
 * avoids browser CORS issues, and caches repeated lookups).
 *
 * Returns null when the location cannot be found or the service is unreachable,
 * so callers can show an honest error instead of guessing coordinates.
 */
export async function geocodeLocation(query: string): Promise<GeocodeResult | null> {
  const trimmed = query.trim()
  if (trimmed.length < 2) return null

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)

  try {
    const params = new URLSearchParams({ q: trimmed })
    const response = await fetch(`/api/geocode?${params.toString()}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })

    if (!response.ok) return null

    const body = (await response.json()) as { result?: GeocodeResult | null }
    const result = body?.result
    if (
      !result ||
      typeof result.latitude !== 'number' ||
      typeof result.longitude !== 'number' ||
      !Number.isFinite(result.latitude) ||
      !Number.isFinite(result.longitude)
    ) {
      return null
    }

    return {
      latitude: result.latitude,
      longitude: result.longitude,
      label: typeof result.label === 'string' && result.label.trim() ? result.label : trimmed,
    }
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}
