import Link from 'next/link'
import { ArrowRight } from 'lucide-react'

const benefits = [
  {
    index: '01',
    title: 'Verification you can inspect',
    description:
      'A Verified mark appears only after our team reviews a physician’s medical registration number and council. Pending profiles remain clearly distinguished.',
  },
  {
    index: '02',
    title: 'Reviews from completed visits',
    description:
      'Only patients who complete an appointment can submit feedback, and every review passes moderation before appearing on a profile.',
  },
  {
    index: '03',
    title: 'Fees and schedules upfront',
    description:
      'Every profile displays consultation fees, qualifications, hospital affiliations, and the physician’s published weekly availability before you book.',
  },
  {
    index: '04',
    title: 'Private medical reports & distance',
    description:
      'Share your location for calculated clinic distance, and receive visit summaries, prescriptions, and lab attachments directly in your patient dashboard.',
  },
]

export function TrustSection() {
  return (
    <section className="section bg-secondary-50">
      <div className="container">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-4">
            <p className="eyebrow">Why MyDoctor</p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-secondary-900 sm:text-4xl">
              Built for informed healthcare decisions
            </h2>
            <p className="mt-3.5 text-sm leading-relaxed text-secondary-600 sm:text-base">
              No paid promotions or opaque rankings. Every detail shown on a doctor’s profile is
              tied directly to a verified record or published clinic schedule.
            </p>
            <Link
              href="/how-it-works"
              className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-primary-700 transition-colors duration-150 hover:text-primary-800"
            >
              Learn how MyDoctor works
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <ol className="grid gap-4 sm:grid-cols-2 lg:col-span-8">
            {benefits.map((benefit) => (
              <li
                key={benefit.index}
                className="rounded-xl border border-secondary-200 bg-white p-6"
              >
                <span className="font-mono text-xs font-medium text-primary-700">
                  {benefit.index}
                </span>
                <h3 className="mt-3 font-display text-xl font-semibold leading-snug text-secondary-900">
                  {benefit.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-secondary-600">
                  {benefit.description}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
