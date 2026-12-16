import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { SpecialtyCardItem } from './specialtyCards'

interface SpecialtyGridProps {
  items: SpecialtyCardItem[]
}

export function SpecialtyGrid({ items }: SpecialtyGridProps) {
  return (
    <section id="specialties" className="section bg-secondary-50">
      <div className="container">
        <div className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="eyebrow">Specialties</p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-secondary-900 sm:text-4xl">
              Browse medical specialties
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-secondary-600 sm:text-base">
              Select a field of care to view verified doctors, qualifications, consultation fees,
              and published clinic schedules.
            </p>
          </div>
          <Link
            href="/specialties"
            className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-primary-700 transition-colors duration-150 hover:text-primary-800"
          >
            View all specialties
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {items.map((item) => (
            <li key={item.key}>
              <Link
                href={item.href}
                className="group flex h-full flex-col justify-between rounded-xl border border-secondary-200 bg-white p-4 transition-colors duration-150 hover:border-primary-300 hover:bg-primary-50/40 sm:p-5"
              >
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-primary-50 text-primary-700 transition-colors duration-150 group-hover:bg-primary-600 group-hover:text-white">
                  <item.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="mt-4">
                  <span className="block text-sm font-semibold leading-snug text-secondary-900 transition-colors duration-150 group-hover:text-primary-800">
                    {item.name}
                  </span>
                  {typeof item.count === 'number' && item.count > 0 && (
                    <span className="mt-1 block text-xs tabular-nums text-secondary-500">
                      {item.count.toLocaleString('en-IN')}{' '}
                      {item.count === 1 ? 'doctor' : 'doctors'}
                    </span>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
