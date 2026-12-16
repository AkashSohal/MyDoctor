import { createClient } from '@/utils/supabase/server'
import { cookies } from 'next/headers'
import { NextRequest, NextResponse } from 'next/server'
import { DOCTOR_SEARCH_COLUMNS } from '@/lib/doctors/columns'
import { getSafeBio } from '@/lib/utils/doctor'
import { haversineDistance } from '@/lib/utils'
import { isValidCoords, parseCoords, resolveDoctorCoords } from '@/lib/utils/location'

// Search results contain only public directory data (no user/private rows),
// so responses may be shared-cached briefly at the CDN/edge.
export const dynamic = 'force-dynamic'

const SEARCH_CACHE_HEADER = 'public, s-maxage=30, stale-while-revalidate=60'
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MAX_IN_MEMORY_ROWS = 500

const SPECIALTY_SYNONYMS: Record<string, string[]> = {
  cardiology: ['cardiologist'],
  cardiologist: ['cardiologist'],
  heart: ['cardiologist'],
  skin: ['dermatologist'],
  hair: ['dermatologist'],
  dermatology: ['dermatologist'],
  dermatologist: ['dermatologist'],
  child: ['pediatrician'],
  children: ['pediatrician'],
  kids: ['pediatrician'],
  baby: ['pediatrician'],
  pediatrics: ['pediatrician'],
  paediatrics: ['pediatrician'],
  pediatrician: ['pediatrician'],
  ortho: ['orthopedic', 'orthopedic-specialist'],
  orthopedic: ['orthopedic', 'orthopedic-specialist'],
  orthopedics: ['orthopedic', 'orthopedic-specialist'],
  bone: ['orthopedic', 'orthopedic-specialist'],
  bones: ['orthopedic', 'orthopedic-specialist'],
  joint: ['orthopedic', 'orthopedic-specialist'],
  eye: ['ophthalmologist'],
  eyes: ['ophthalmologist'],
  vision: ['ophthalmologist'],
  ophthalmology: ['ophthalmologist'],
  ent: ['ent-specialist'],
  ear: ['ent-specialist'],
  nose: ['ent-specialist'],
  throat: ['ent-specialist'],
  neuro: ['neurologist'],
  neurology: ['neurologist'],
  brain: ['neurologist'],
  nerve: ['neurologist'],
  mental: ['psychiatrist'],
  psychiatry: ['psychiatrist'],
  dental: ['dentist'],
  tooth: ['dentist'],
  teeth: ['dentist'],
  dentist: ['dentist'],
  gynecology: ['gynecologist'],
  gynaecology: ['gynecologist'],
  gynaecologist: ['gynecologist'],
  gynecologist: ['gynecologist'],
  women: ['gynecologist'],
  pregnancy: ['gynecologist'],
  gastro: ['gastroenterologist'],
  gastroenterology: ['gastroenterologist'],
  stomach: ['gastroenterologist'],
  lung: ['pulmonologist'],
  lungs: ['pulmonologist'],
  chest: ['pulmonologist'],
  pulmonology: ['pulmonologist'],
  kidney: ['nephrologist'],
  nephrology: ['nephrologist'],
  urology: ['urologist'],
  cancer: ['oncologist'],
  oncology: ['oncologist'],
  diabetes: ['endocrinologist'],
  thyroid: ['endocrinologist'],
  endocrinology: ['endocrinologist'],
  general: ['general-physician'],
  physician: ['general-physician'],
  gp: ['general-physician'],
  fever: ['general-physician'],
}

function sanitizeQuery(q: string): string {
  return q.replace(/[,(){}"'\\%_]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100)
}

function parsePositiveInt(raw: string | null, fallback: number, min: number, max: number): number {
  if (!raw) return fallback
  const value = Number.parseInt(raw, 10)
  if (!Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, value))
}

function parseOptionalNumber(raw: string | null, min: number, max: number): number | null {
  if (raw === null || raw.trim() === '') return null
  const value = Number(raw)
  if (!Number.isFinite(value) || value < min || value > max) return null
  return value
}

// Map raw PostgREST/database failures to messages that are safe and useful
// for end users. Implementation details stay in the server logs only.
function describeSearchError(error: { message?: string } | null): string {
  const message = (error?.message || '').toLowerCase()
  if (
    message.includes('could not find the table') ||
    message.includes('schema cache') ||
    message.includes('does not exist') ||
    message.includes('permission denied') ||
    message.includes('invalid api key')
  ) {
    return 'Doctor directory is temporarily unavailable. Please try again later.'
  }
  if (message.includes('timeout') || message.includes('socket') || message.includes('fetch failed')) {
    return 'The search service timed out. Please try again.'
  }
  return 'Could not search doctors right now. Please try again.'
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

// Specialties are a tiny, rarely changing public table — cache in the server
// process so every search request doesn't re-fetch the whole list.
const SPECIALTY_CACHE_TTL_MS = 60_000
let specialtyCache: { rows: { id: string; name: string }[]; at: number } | null = null

async function getCachedSpecialties(
  supabase: ReturnType<typeof createClient>
): Promise<{ rows: { id: string; name: string }[]; failed: boolean }> {
  if (specialtyCache && Date.now() - specialtyCache.at < SPECIALTY_CACHE_TTL_MS) {
    return { rows: specialtyCache.rows, failed: false }
  }
  const { data, error } = await supabase.from('specialties').select('id, name')
  if (error) return { rows: [], failed: true }
  specialtyCache = { rows: data ?? [], at: Date.now() }
  return { rows: specialtyCache.rows, failed: false }
}

/**
 * Resolve a specialty query param to a specialties row id.
 * Accepts a UUID id, a slug (e.g. "general-physician"), a name (e.g. "Cardiologist"),
 * or a common synonym (e.g. "cardiology", "skin").
 */
async function resolveSpecialtyId(
  supabase: ReturnType<typeof createClient>,
  specialty: string
): Promise<{ id: string | null; failed: boolean }> {
  if (UUID_RE.test(specialty)) {
    const { data, error } = await supabase
      .from('specialties')
      .select('id')
      .eq('id', specialty)
      .maybeSingle()
    if (error) return { id: null, failed: true }
    if (data) return { id: data.id, failed: false }
  }

  const { rows, failed } = await getCachedSpecialties(supabase)
  if (failed) return { id: null, failed: true }

  const target = slugify(specialty)
  const exact = rows.find((s) => slugify(s.name) === target)
  if (exact) return { id: exact.id, failed: false }

  const aliases = SPECIALTY_SYNONYMS[target] ?? []
  for (const alias of aliases) {
    const aliasMatch = rows.find((s) => slugify(s.name) === alias || slugify(s.name).includes(alias))
    if (aliasMatch) return { id: aliasMatch.id, failed: false }
  }

  return { id: null, failed: false }
}

/** Find specialty ids that match a free-text query (e.g. "Skin specialist", "Cardiologist near me"). */
function findMatchingSpecialtyIds(rows: { id: string; name: string }[], rawQuery: string): string[] {
  const cleaned = rawQuery
    .toLowerCase()
    .replace(/\b(near me|nearby|around me|closest|best|doctor|doctors|specialist|specialists|clinic|dr)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  if (cleaned.length < 2) return []

  const cleanedSlug = slugify(cleaned)
  const tokens = cleaned.split(/\s+/).filter((t) => t.length >= 2)
  const matched = new Set<string>()

  for (const row of rows) {
    const rowLower = row.name.toLowerCase()
    const rowSlug = slugify(row.name)
    if (rowLower.includes(cleaned) || cleaned.includes(rowLower) || rowSlug === cleanedSlug) {
      matched.add(row.id)
      continue
    }
    for (const token of tokens) {
      if (token.length >= 4 && rowLower.includes(token)) {
        matched.add(row.id)
        break
      }
      const aliases = SPECIALTY_SYNONYMS[token]
      if (aliases && aliases.some((a) => rowSlug === a || rowSlug.includes(a))) {
        matched.add(row.id)
        break
      }
    }
  }

  return Array.from(matched)
}

/** Return current weekday (0=Sun..6=Sat) and HH:MM in Asia/Kolkata so schedules match regardless of server TZ. */
function getClinicClock(): { today: number; currentTime: string } {
  const now = new Date()
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kolkata',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now)
    const weekdayLabel = parts.find((p) => p.type === 'weekday')?.value ?? 'Sun'
    const hour = (parts.find((p) => p.type === 'hour')?.value ?? '00').replace('24', '00')
    const minute = parts.find((p) => p.type === 'minute')?.value ?? '00'
    const dayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }
    return {
      today: dayMap[weekdayLabel] ?? now.getDay(),
      currentTime: `${hour.padStart(2, '0')}:${minute.padStart(2, '0')}`,
    }
  } catch {
    return { today: now.getDay(), currentTime: now.toTimeString().slice(0, 5) }
  }
}

function searchResponse(payload: Record<string, unknown>, status = 200) {
  return NextResponse.json(payload, {
    status,
    headers: status === 200 ? { 'Cache-Control': SEARCH_CACHE_HEADER } : undefined,
  })
}

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies()
    const supabase = createClient(cookieStore)
    const searchParams = request.nextUrl.searchParams

    const parsedCoords = parseCoords(searchParams.get('lat'), searchParams.get('lng'))
    const hasLocation = parsedCoords !== null
    const lat = parsedCoords?.latitude ?? 0
    const lng = parsedCoords?.longitude ?? 0

    const page = parsePositiveInt(searchParams.get('page'), 1, 1, 1000)
    const perPage = parsePositiveInt(searchParams.get('per_page'), 20, 1, 50)
    const q = sanitizeQuery(searchParams.get('q') || '')

    const specialty = searchParams.get('specialty')?.trim() || null
    const maxDistance = parseOptionalNumber(
      searchParams.get('distance_km') ?? searchParams.get('distance'),
      0.1,
      500
    )
    const minRating = parseOptionalNumber(searchParams.get('min_rating'), 0, 5)
    const minExperience = parseOptionalNumber(searchParams.get('min_experience'), 0, 100)
    const maxFee = parseOptionalNumber(searchParams.get('max_fee'), 0, 1_000_000)
    const availableToday = searchParams.get('available_today') === 'true'
    const availableNow = searchParams.get('available_now') === 'true'
    const hospitalId = searchParams.get('hospital_id')?.trim() || null
    const gender = searchParams.get('gender')?.trim() || null
    const language = searchParams.get('language')?.trim() || null
    const sortBy = searchParams.get('sort_by') || 'best_match'

    const locationRequired = Boolean((maxDistance !== null || sortBy === 'nearest') && !hasLocation)

    // When filtering or sorting by computed fields (distance / availability),
    // fetch the full matching candidate set (up to MAX_IN_MEMORY_ROWS) before
    // paginating so nearby or available doctors outside page 1 are never dropped.
    const needsInMemoryPaging = Boolean(
      (hasLocation && (maxDistance !== null || sortBy === 'nearest')) ||
        sortBy === 'available_today' ||
        availableToday ||
        availableNow
    )

    let query = supabase
      .from('doctors')
      .select(DOCTOR_SEARCH_COLUMNS, needsInMemoryPaging ? undefined : { count: 'exact' })
      .eq('verification_status', 'verified')

    // Hospital filter: resolve through the doctor_hospitals join table
    if (hospitalId) {
      if (!UUID_RE.test(hospitalId)) {
        return searchResponse({
          doctors: [],
          total_count: 0,
          page,
          per_page: perPage,
          has_more: false,
          location_required: locationRequired,
          message: 'Unknown hospital',
        })
      }
      const { data: links, error: linksError } = await supabase
        .from('doctor_hospitals')
        .select('doctor_id')
        .eq('hospital_id', hospitalId)
      if (linksError) {
        console.error('Hospital doctor lookup error:', linksError)
        return NextResponse.json({ error: describeSearchError(linksError) }, { status: 500 })
      }
      const doctorIds = links?.map((l) => l.doctor_id) || []
      if (doctorIds.length === 0) {
        return searchResponse({
          doctors: [],
          total_count: 0,
          page,
          per_page: perPage,
          has_more: false,
          location_required: locationRequired,
        })
      }
      query = query.in('id', doctorIds)
    }

    // Specialty filter (UUID, slug, name, or common alias)
    if (specialty) {
      const { id: specialtyId, failed } = await resolveSpecialtyId(supabase, specialty)
      if (failed) {
        return NextResponse.json(
          { error: 'Could not load specialties right now. Please try again.' },
          { status: 500 }
        )
      }
      if (!specialtyId) {
        return searchResponse({
          doctors: [],
          total_count: 0,
          page,
          per_page: perPage,
          has_more: false,
          location_required: locationRequired,
          message: `No doctors found for specialty "${specialty}"`,
        })
      }
      query = query.eq('specialization_id', specialtyId)
    }

    if (minRating !== null) {
      query = query.gte('rating_average', minRating)
    }

    if (minExperience !== null) {
      query = query.gte('experience_years', Math.floor(minExperience))
    }

    if (gender && ['male', 'female', 'other'].includes(gender.toLowerCase())) {
      query = query.ilike('gender', gender)
    }

    if (language) {
      query = query.contains('languages', [language.slice(0, 40)])
    }

    if (maxFee !== null) {
      query = query.lte('consultation_fee', Math.floor(maxFee))
    }

    // Free-text search: match doctor name, qualifications, matching specialties,
    // or affiliated verified hospital names.
    if (q) {
      const coreQuery = q
        .replace(/\b(near me|nearby|around me)\b/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim()
      const searchTerm = coreQuery || q

      const orClauses = [
        `full_name.ilike.%${searchTerm}%`,
        `qualifications.cs.{${searchTerm}}`,
      ]

      const [{ rows: allSpecialties }, matchedHospitalsRes] = await Promise.all([
        getCachedSpecialties(supabase),
        supabase
          .from('hospitals')
          .select('id')
          .eq('verification_status', 'verified')
          .neq('is_active', false)
          .ilike('name', `%${searchTerm}%`)
          .limit(25),
      ])

      const matchedSpecialtyIds = findMatchingSpecialtyIds(allSpecialties, searchTerm)
      if (matchedSpecialtyIds.length > 0) {
        orClauses.push(`specialization_id.in.(${matchedSpecialtyIds.join(',')})`)
      }

      const matchedHospitalIds = (matchedHospitalsRes.data ?? [])
        .map((h: { id: string }) => h.id)
        .filter((id) => UUID_RE.test(id))

      if (matchedHospitalIds.length > 0) {
        const { data: hospLinks } = await supabase
          .from('doctor_hospitals')
          .select('doctor_id')
          .in('hospital_id', matchedHospitalIds)
        const matchedDoctorIds = Array.from(
          new Set(
            (hospLinks ?? [])
              .map((l: { doctor_id: string }) => l.doctor_id)
              .filter((id) => UUID_RE.test(id))
          )
        )
        if (matchedDoctorIds.length > 0) {
          orClauses.push(`id.in.(${matchedDoctorIds.join(',')})`)
        }
      }

      query = query.or(orClauses.join(','))
    }

    // Add sorting that only uses real columns (distance & availability are applied below)
    switch (sortBy) {
      case 'highest_rated':
        query = query.order('rating_average', { ascending: false })
        break
      case 'most_experienced':
        query = query.order('experience_years', { ascending: false })
        break
      case 'lowest_fee':
        query = query.order('consultation_fee', { ascending: true })
        break
      case 'nearest':
      case 'available_today':
      case 'best_match':
      default:
        query = query
          .order('rating_average', { ascending: false })
          .order('verified_review_count', { ascending: false })
          .order('experience_years', { ascending: false })
        break
    }

    const from = (page - 1) * perPage
    const to = from + perPage - 1
    query = needsInMemoryPaging ? query.range(0, MAX_IN_MEMORY_ROWS - 1) : query.range(from, to)

    const { data: doctors, error, count } = (await query) as unknown as {
      data: any[] | null
      error: { message: string } | null
      count: number | null
    }

    if (error) {
      console.error('Doctor search error:', error)
      return NextResponse.json({ error: describeSearchError(error) }, { status: 500 })
    }

    // Fetch hospitals for the fetched doctors (single query, not N+1)
    const doctorIds = doctors?.map((d) => d.id) || []
    let doctorHospitals: Array<{ doctor_id: string; hospital: any }> = []
    if (doctorIds.length > 0) {
      const { data } = await supabase
        .from('doctor_hospitals')
        .select(
          'doctor_id, hospital:hospitals(id, name, address, latitude, longitude, phone, verification_status, is_active)'
        )
        .in('doctor_id', doctorIds)
      doctorHospitals = (data ?? []) as Array<{ doctor_id: string; hospital: any }>
    }

    // Attach only verified, active hospitals to doctors (and drop any bio that
    // leaked an internal id). Pending submissions must not appear publicly.
    const doctorsWithHospitals =
      doctors?.map((doctor) => ({
        ...doctor,
        bio: getSafeBio(doctor.bio),
        hospitals:
          doctorHospitals
            ?.filter(
              (dh) =>
                dh.doctor_id === doctor.id &&
                dh.hospital?.verification_status === 'verified' &&
                dh.hospital.is_active !== false
            )
            .map((dh) => dh.hospital) || [],
      })) || []

    // Calculate distances when the patient's location is known, falling back
    // to the doctor's nearest verified affiliated hospital when the doctor's
    // own coordinates are unset.
    const doctorsWithDistance = doctorsWithHospitals.map((doctor) => {
      const resolved = resolveDoctorCoords(doctor, {
        refLat: hasLocation ? lat : undefined,
        refLng: hasLocation ? lng : undefined,
        hospitalId,
      })
      const withCoords =
        !isValidCoords(doctor.latitude, doctor.longitude) && resolved
          ? { ...doctor, latitude: resolved.latitude, longitude: resolved.longitude }
          : doctor

      if (hasLocation && resolved) {
        const dist = haversineDistance(lat, lng, resolved.latitude, resolved.longitude)
        return { ...withCoords, distance_km: Math.round(dist * 10) / 10 }
      }
      return withCoords
    })

    // Apply distance filter after computation
    let filteredDoctors = doctorsWithDistance
    if (maxDistance !== null && hasLocation) {
      filteredDoctors = filteredDoctors.filter(
        (d) => typeof d.distance_km === 'number' && d.distance_km <= maxDistance
      )
    }

    const { today, currentTime } = getClinicClock()
    const isDoctorAvailableToday = (doctor: any) =>
      Boolean(
        doctor.availability?.some(
          (a: { day_of_week: number; is_active: boolean }) =>
            a.day_of_week === today && a.is_active
        )
      )

    if (availableToday || availableNow) {
      filteredDoctors = filteredDoctors.filter((doctor) => {
        if (!isDoctorAvailableToday(doctor)) return false
        if (availableNow) {
          return Boolean(
            doctor.availability?.some(
              (a: { day_of_week: number; is_active: boolean; start_time: string; end_time: string }) =>
                a.day_of_week === today &&
                a.is_active &&
                a.start_time.slice(0, 5) <= currentTime &&
                a.end_time.slice(0, 5) >= currentTime
            )
          )
        }
        return true
      })
    }

    if (sortBy === 'nearest' && hasLocation) {
      filteredDoctors = [...filteredDoctors].sort(
        (a, b) => (a.distance_km ?? Infinity) - (b.distance_km ?? Infinity)
      )
    } else if (sortBy === 'available_today') {
      filteredDoctors = [...filteredDoctors].sort((a, b) => {
        const aToday = isDoctorAvailableToday(a) ? 0 : 1
        const bToday = isDoctorAvailableToday(b) ? 0 : 1
        return aToday - bToday
      })
    }

    const totalCount = needsInMemoryPaging
      ? filteredDoctors.length
      : count ?? filteredDoctors.length
    const pageDoctors = needsInMemoryPaging
      ? filteredDoctors.slice(from, from + perPage)
      : filteredDoctors
    const hasMore = from + pageDoctors.length < totalCount

    return searchResponse({
      doctors: pageDoctors,
      total_count: totalCount,
      page,
      per_page: perPage,
      has_more: hasMore,
      location_required: locationRequired,
    })
  } catch (error) {
    console.error('API Error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
