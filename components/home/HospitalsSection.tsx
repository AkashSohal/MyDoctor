import Link from 'next/link'
import { Building2, MapPin, Navigation, ArrowRight, BadgeCheck } from 'lucide-react'

export interface HospitalCardData {
  id: string
  name: string
  address: string
  phone?: string | null
  website?: string | null
  latitude?: number | null
  longitude?: number | null
  verification_status?: string | null
  doctorCount?: number | null
}

interface HospitalsSectionProps {
  hospitals: HospitalCardData[]
}

function directionsUrl(hospital: HospitalCardData): string | null {
  if (hospital.latitude && hospital.longitude) {
    return `https://www.google.com/maps/dir/?api=1&destination=${hospital.latitude},${hospital.longitude}`
  }
  if (hospital.address) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(hospital.address)}`
  }
  return null
}

function safeExternalUrl(raw?: string | null): string | null {
  if (!raw) return null
  try {
    const parsed = new URL(raw)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : null
  } catch {
    return null
  }
}

export function HospitalsSection({ hospitals }: HospitalsSectionProps) {
  return (
    <section className="section bg-secondary-50">
      <div className="container">
        <div className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="eyebrow">Hospitals &amp; clinics</p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-secondary-900 sm:text-4xl">
              Healthcare around you
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-secondary-600 sm:text-base">
              Verified hospitals and clinics listed on MyDoctor, along with their locations,
              contact details, and affiliated specialists.
            </p>
          </div>
          <Link
            href="/hospitals"
            className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-primary-700 transition-colors duration-150 hover:text-primary-800"
          >
            View all facilities
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {hospitals.length === 0 ? (
          <div className="rounded-xl border border-secondary-200 bg-white px-6 py-12 text-center">
            <span className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-lg border border-secondary-200 bg-secondary-50 text-secondary-500">
              <Building2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <h3 className="mt-4 font-display text-xl font-semibold text-secondary-900">
              No hospitals listed yet
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-secondary-600">
              Facilities appear here after verification. You can still browse doctors by specialty.
            </p>
            <Link
              href="/doctors"
              className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-primary-700 transition-colors duration-150 hover:text-primary-800"
            >
              Browse doctors
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {hospitals.map((hospital) => {
              const directions = directionsUrl(hospital)
              const website = safeExternalUrl(hospital.website)
              return (
                <li
                  key={hospital.id}
                  className="flex flex-col rounded-xl border border-secondary-200 bg-white p-6 transition-colors duration-150 hover:border-secondary-300"
                >
                  <div className="flex items-start gap-3.5">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-700">
                      <Building2 className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <Link
                          href={`/hospitals/${encodeURIComponent(hospital.id)}`}
                          className="truncate text-base font-semibold text-secondary-900 transition-colors duration-150 hover:text-primary-700"
                        >
                          {hospital.name}
                        </Link>
                        {hospital.verification_status === 'verified' && (
                          <span
                            className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-primary-700"
                            title="Verified by MyDoctor"
                          >
                            <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            Verified
                          </span>
                        )}
                      </div>
                      <p className="mt-1 flex items-start gap-1.5 text-sm text-secondary-500">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-secondary-400" aria-hidden="true" />
                        <span>{hospital.address}</span>
                      </p>
                    </div>
                  </div>

                  {/* Unboxed inline metadata */}
                  <div className="mb-5 mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-secondary-600">
                    {typeof hospital.doctorCount === 'number' && (
                      <span className="tabular-nums">
                        {hospital.doctorCount.toLocaleString('en-IN')}{' '}
                        {hospital.doctorCount === 1 ? 'doctor' : 'doctors'}
                      </span>
                    )}
                    {hospital.phone && (
                      <>
                        {typeof hospital.doctorCount === 'number' && (
                          <span className="text-secondary-300" aria-hidden="true">·</span>
                        )}
                        <a
                          href={`tel:${hospital.phone}`}
                          className="tabular-nums transition-colors duration-150 hover:text-primary-700 hover:underline underline-offset-2"
                        >
                          {hospital.phone}
                        </a>
                      </>
                    )}
                    {website && (
                      <>
                        <span className="text-secondary-300" aria-hidden="true">·</span>
                        <a
                          href={website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="transition-colors duration-150 hover:text-primary-700 hover:underline underline-offset-2"
                        >
                          Website
                        </a>
                      </>
                    )}
                  </div>

                  <div className="mt-auto flex flex-wrap items-center gap-4 border-t border-secondary-100 pt-4 text-sm font-medium">
                    <Link
                      href={`/doctors?hospital_id=${encodeURIComponent(hospital.id)}`}
                      className="inline-flex items-center gap-1.5 text-primary-700 transition-colors duration-150 hover:text-primary-800"
                    >
                      Doctors here
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                    {directions && (
                      <a
                        href={directions}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-secondary-600 transition-colors duration-150 hover:text-secondary-900"
                      >
                        <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                        Directions
                      </a>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}
