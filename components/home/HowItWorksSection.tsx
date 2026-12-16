import Link from 'next/link'
import { ArrowRight } from 'lucide-react'

const steps = [
  {
    step: '01',
    title: 'Search nearby',
    description:
      'Enter a city, PIN code, specialty, or doctor name. Optionally share your location to sort clinics by actual distance.',
    href: '/doctors',
    hrefLabel: 'Start searching',
  },
  {
    step: '02',
    title: 'Compare clearly',
    description:
      'Inspect medical registration, qualifications, experience, consultation fees, affiliated hospitals, and open slots side by side.',
    href: '/specialties',
    hrefLabel: 'Browse specialties',
  },
  {
    step: '03',
    title: 'Book & receive reports',
    description:
      'Choose an open time slot, track your appointment status, and review any private medical report your doctor shares after the visit.',
    href: '/how-it-works',
    hrefLabel: 'See the full flow',
  },
]

export function HowItWorksSection() {
  return (
    <section className="section border-y border-secondary-200 bg-white">
      <div className="container">
        <div className="mb-12 max-w-2xl">
          <p className="eyebrow">Simple process</p>
          <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-secondary-900 sm:text-4xl">
            How it works
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-secondary-600 sm:text-base">
            Three straightforward steps from finding the right clinician to reviewing your visit
            record.
          </p>
        </div>

        <ol className="grid gap-8 md:grid-cols-3 md:gap-10">
          {steps.map((item) => (
            <li
              key={item.step}
              className="flex flex-col border-t-2 border-secondary-200 pt-6 first:border-primary-600"
            >
              <span className="font-mono text-xs font-medium tracking-wider text-primary-700">
                STEP {item.step}
              </span>
              <h3 className="mt-3 font-display text-2xl font-semibold tracking-tight text-secondary-900">
                {item.title}
              </h3>
              <p className="mt-2.5 flex-1 text-sm leading-relaxed text-secondary-600">
                {item.description}
              </p>
              <Link
                href={item.href}
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-primary-700 transition-colors duration-150 hover:text-primary-800"
              >
                {item.hrefLabel}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
