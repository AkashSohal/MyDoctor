import { Metadata } from 'next'
import Link from 'next/link'
import { unstable_cache } from 'next/cache'
import { createPublicClient } from '@/utils/supabase/public'
import { Button } from '@/components/ui/button'
import { HOMEPAGE_SPECIALTIES } from '@/components/home/specialtyCards'
import { Stethoscope, ArrowRight } from 'lucide-react'

export const metadata: Metadata = {
  title: 'Medical Specialties | MyDoctor',
  description: 'Browse all medical specialties and find verified specialists near you.',
}

export const revalidate = 300

const getSpecialtiesWithCounts = unstable_cache(
  async () => {
    const supabase = createPublicClient()
    const { data } = await supabase
      .from('specialties')
      .select(`
        id,
        name,
        description,
        icon,
        doctors:doctors(count)
      `)
      .order('name')
    return data ?? []
  },
  ['specialties-with-counts'],
  { revalidate: 300, tags: ['specialties'] }
)

export default async function SpecialtiesPage() {
  const specialtiesWithCounts = await getSpecialtiesWithCounts()
  const hasLiveSpecialties = Array.isArray(specialtiesWithCounts) && specialtiesWithCounts.length > 0

  return (
    <div className="min-h-screen bg-secondary-50">
      <section className="border-b border-secondary-200 bg-white">
        <div className="container py-12 sm:py-14">
          <p className="eyebrow">Directory</p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-secondary-900 sm:text-4xl lg:text-5xl">
            Medical specialties
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-secondary-600 sm:text-base">
            Explore specialists across major fields of care. Every verified profile displays
            reviewed registration details, qualifications, fees, and published clinic hours.
          </p>
        </div>
      </section>

      <section className="container py-10 sm:py-12">
        {hasLiveSpecialties ? (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {specialtiesWithCounts.map((specialty) => {
              const doctorCount = specialty.doctors?.[0]?.count || 0
              return (
                <li key={specialty.id}>
                  <Link
                    href={`/doctors?specialty=${encodeURIComponent(specialty.id)}`}
                    className="group flex h-full flex-col rounded-xl border border-secondary-200 bg-white p-5 transition-colors duration-150 hover:border-primary-300 hover:bg-primary-50/30"
                  >
                    <div className="mb-4 flex items-start gap-3.5">
                      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-700 transition-colors duration-150 group-hover:bg-primary-600 group-hover:text-white">
                        <Stethoscope className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <h2 className="truncate text-base font-semibold text-secondary-900 transition-colors duration-150 group-hover:text-primary-800">
                          {specialty.name}
                        </h2>
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-secondary-500">
                          {specialty.description || 'Verified medical specialist'}
                        </p>
                      </div>
                    </div>
                    <div className="mt-auto flex items-center justify-between border-t border-secondary-100 pt-3.5 text-xs">
                      <span className="tabular-nums text-secondary-500">
                        {doctorCount.toLocaleString('en-IN')}{' '}
                        {doctorCount === 1 ? 'doctor' : 'doctors'}
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-primary-700">
                        View
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    </div>
                  </Link>
                </li>
              )
            })}
          </ul>
        ) : (
          <>
            <p className="mb-6 text-sm text-secondary-600">
              Showing standard medical specialties. Live doctor counts update automatically as
              verified physicians and clinics join the directory.
            </p>
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {HOMEPAGE_SPECIALTIES.map((item) => (
                <li key={item.key}>
                  <Link
                    href={`/doctors?q=${encodeURIComponent(item.searchQuery || item.name)}`}
                    className="group flex h-full items-center justify-between gap-3 rounded-xl border border-secondary-200 bg-white p-5 transition-colors duration-150 hover:border-primary-300 hover:bg-primary-50/30"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-700 transition-colors duration-150 group-hover:bg-primary-600 group-hover:text-white">
                        <item.icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="truncate text-sm font-semibold text-secondary-900 group-hover:text-primary-800">
                        {item.name}
                      </span>
                    </div>
                    <ArrowRight
                      className="h-4 w-4 shrink-0 text-secondary-400 transition-colors duration-150 group-hover:text-primary-700"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}

        <div className="mt-12 rounded-xl border border-secondary-200 bg-white p-6 sm:flex sm:items-center sm:justify-between sm:gap-8 sm:p-8">
          <div className="max-w-xl">
            <h2 className="font-display text-2xl font-semibold text-secondary-900">
              Looking for a specific sub-specialty?
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-secondary-600">
              Search directly by qualification, symptom, or doctor name, or learn more about how
              MyDoctor curates verified clinical profiles.
            </p>
          </div>
          <div className="mt-5 flex flex-wrap gap-3 sm:mt-0 sm:shrink-0">
            <Button asChild>
              <Link href="/doctors">Search directory</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/about">About MyDoctor</Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  )
}