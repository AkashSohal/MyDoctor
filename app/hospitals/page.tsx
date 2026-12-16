import { Metadata } from 'next'
import Link from 'next/link'
import { getHospitalList } from '@/lib/hospitals/list'
import { Button } from '@/components/ui/button'
import { Building2, MapPin, ArrowRight, BadgeCheck } from 'lucide-react'

export const metadata: Metadata = {
  title: 'Hospitals & Clinics | MyDoctor',
  description:
    'Find verified hospitals and clinics with trusted doctors. View locations, contact info, and doctor availability.',
}

export const revalidate = 300

export default async function HospitalsPage() {
  const hospitals = await getHospitalList()

  return (
    <div className="min-h-screen bg-secondary-50">
      <section className="border-b border-secondary-200 bg-white">
        <div className="container py-12 sm:py-14">
          <p className="eyebrow">Facilities</p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-secondary-900 sm:text-4xl lg:text-5xl">
            Hospitals &amp; clinics
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-secondary-600 sm:text-base">
            Browse verified healthcare facilities with affiliated doctors, street addresses,
            contact numbers, and available specialties.
          </p>
        </div>
      </section>

      <section className="container py-10 sm:py-12">
        {hospitals && hospitals.length > 0 ? (
          <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {hospitals.map((hospital) => {
              const count = hospital.doctors?.[0]?.count || 0
              return (
                <li key={hospital.id}>
                  <Link
                    href={`/hospitals/${encodeURIComponent(hospital.id)}`}
                    className="group flex h-full flex-col rounded-xl border border-secondary-200 bg-white p-6 transition-colors duration-150 hover:border-primary-300"
                  >
                    <div className="flex items-start gap-3.5">
                      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-700 transition-colors duration-150 group-hover:bg-primary-600 group-hover:text-white">
                        <Building2 className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <h2 className="truncate text-base font-semibold text-secondary-900 transition-colors duration-150 group-hover:text-primary-800">
                            {hospital.name}
                          </h2>
                          {hospital.verification_status === 'verified' && (
                            <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-primary-700">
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

                    <div className="mb-4 mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-secondary-600">
                      <span className="tabular-nums">
                        {count.toLocaleString('en-IN')} {count === 1 ? 'doctor' : 'doctors'}
                      </span>
                      {hospital.phone && (
                        <>
                          <span className="text-secondary-300" aria-hidden="true">·</span>
                          <span className="tabular-nums">{hospital.phone}</span>
                        </>
                      )}
                    </div>

                    <div className="mt-auto flex items-center justify-between border-t border-secondary-100 pt-3.5 text-xs font-semibold text-primary-700">
                      <span>View facility details</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </div>
                  </Link>
                </li>
              )
            })}
          </ul>
        ) : (
          <div className="mx-auto max-w-lg rounded-xl border border-secondary-200 bg-white px-6 py-14 text-center">
            <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-lg border border-secondary-200 bg-secondary-50 text-secondary-500">
              <Building2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-display text-2xl font-semibold text-secondary-900">
              No hospitals listed yet
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-secondary-600">
              Verified hospitals and clinics appear here once their details are reviewed. You can
              browse specialties or search doctors in the meantime.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Button asChild>
                <Link href="/doctors">Browse doctors</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/specialties">View specialties</Link>
              </Button>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}