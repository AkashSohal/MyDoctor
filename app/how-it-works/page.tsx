import { Metadata } from 'next'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { EditorialImage } from '@/components/common/EditorialImage'
import { Check, ChevronRight, ArrowRight } from 'lucide-react'

export const metadata: Metadata = {
  title: 'How It Works | MyDoctor',
  description:
    'Learn how to find, compare, and book appointments with verified doctors on MyDoctor in three simple steps.',
}

const steps = [
  {
    id: 'search',
    number: '01',
    title: 'Search & discover nearby care',
    description:
      'Start with a specialty, doctor name, qualification, or hospital. Use your current location to measure distance, or enter a city, locality, or PIN code.',
    image: '/images/step_search_clinic_1797450686351.jpg',
    imageAlt: 'Bright, calm modern medical clinic reception desk bathed in natural daylight',
    details: [
      'Filter by specialty, experience, consultation fee, and availability',
      'Search by physician name, qualification (such as MBBS), or clinic',
      'Share location optionally for calculated GPS distance',
      'Browse without creating an account first',
    ],
  },
  {
    id: 'verification',
    number: '02',
    title: 'Compare verified profiles side by side',
    description:
      'Every doctor submits their medical registration number and council for review before receiving a Verified mark. Compare up to three clinicians at once.',
    image: '/images/step_compare_review_1797450687003.jpg',
    imageAlt: 'Physician and patient calmly reviewing printed clinical notes together at a sunlit desk',
    details: [
      'Verified mark displayed only after credential review',
      'Qualifications, years of experience, and hospital affiliations',
      'Patient ratings submitted strictly after completed appointments',
      'Consultation fees and weekly schedules listed upfront',
      'Transparent Best Match ranking with no paid promotions',
    ],
  },
  {
    id: 'book',
    number: '03',
    title: 'Book your visit & receive reports',
    description:
      'Pick a clinic location and open time slot, track your appointment status, and view private visit reports shared directly by your doctor after the consultation.',
    image: '/images/step_book_visit_1797450687809.jpg',
    imageAlt: 'Serene contemporary outpatient hospital corridor with natural morning daylight and pine-teal accent wall',
    details: [
      'Choose a hospital or clinic and published time slot',
      'Enter patient details and an optional note for the doctor',
      'Track pending, confirmed, and completed appointment status',
      'Open Google Maps directions straight to the facility',
      'Access private prescriptions, summaries, and attachments in your dashboard',
    ],
  },
]

const faqs = [
  {
    q: 'Is MyDoctor free for patients?',
    a: 'Yes. Searching the directory, comparing doctors, requesting appointments, and reading medical reports shared by your physician are completely free for patients.',
  },
  {
    q: 'How are doctors verified?',
    a: 'Physicians submit their medical registration number, state or national council, and qualifications during onboarding. Our team reviews those details before displaying a Verified mark.',
  },
  {
    q: 'Who can leave a patient review?',
    a: 'Only signed-in patients with a completed appointment can submit a review, and submitted reviews are moderated before publication.',
  },
  {
    q: 'How do medical reports stay private?',
    a: 'Reports written or uploaded by a doctor are tied strictly to that physician and patient account. Attachments are stored privately and streamed only after verifying the caller’s session and ownership.',
  },
  {
    q: 'Do I need an account to browse?',
    a: 'No. Anyone can search doctors, explore specialties, and inspect verified hospitals without signing in. An account is needed to request appointments, save reports, or post reviews.',
  },
  {
    q: 'Can I book an appointment for a family member?',
    a: 'Yes. During booking you can supply the patient’s name and contact details along with any optional note for the clinic.',
  },
]

export default function HowItWorksPage() {
  return (
    <div className="min-h-screen bg-secondary-50">
      {/* Header */}
      <section className="border-b border-secondary-200 bg-white">
        <div className="container py-14 sm:py-16 lg:py-20">
          <div className="max-w-3xl">
            <p className="eyebrow">Three-step guide</p>
            <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight text-secondary-900 sm:text-5xl">
              How MyDoctor{' '}
              <span className="font-normal italic text-primary-700">works</span>
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-secondary-600 sm:text-lg">
              Find verified physicians, compare transparent schedules and fees, book an appointment,
              and keep your consultation reports organized in one place.
            </p>
          </div>
        </div>
      </section>

      {/* Alternating editorial steps with photography */}
      <section className="section bg-white">
        <div className="container space-y-16 lg:space-y-24">
          {steps.map((step, index) => (
            <div
              key={step.number}
              id={step.id}
              className="grid scroll-mt-24 items-center gap-8 lg:grid-cols-12 lg:gap-12"
            >
              <div
                className={
                  index % 2 === 1 ? 'lg:col-span-6 lg:order-2' : 'lg:col-span-6'
                }
              >
                <span className="font-mono text-xs font-medium tracking-wider text-primary-700">
                  STEP {step.number}
                </span>
                <h2 className="mt-2.5 font-display text-3xl font-semibold tracking-tight text-secondary-900">
                  {step.title}
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-secondary-600 sm:text-base">
                  {step.description}
                </p>
                <ul className="mt-6 space-y-2.5">
                  {step.details.map((detail) => (
                    <li
                      key={detail}
                      className="flex items-start gap-2.5 text-sm text-secondary-700"
                    >
                      <Check
                        className="mt-0.5 h-4 w-4 shrink-0 text-primary-700"
                        aria-hidden="true"
                      />
                      <span>{detail}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div
                className={
                  index % 2 === 1 ? 'lg:col-span-6 lg:order-1' : 'lg:col-span-6'
                }
              >
                <EditorialImage
                  src={step.image}
                  alt={step.imageAlt}
                  fallbackLabel={step.title}
                  className="aspect-[16/10] w-full rounded-2xl border border-secondary-200"
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section className="section border-t border-secondary-200 bg-secondary-50">
        <div className="container">
          <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-4">
              <p className="eyebrow">FAQ</p>
              <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-secondary-900">
                Common questions
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-secondary-600">
                Straight answers on verification, reviews, privacy, and booking.
              </p>
            </div>

            <div className="space-y-3 lg:col-span-8">
              {faqs.map((faq) => (
                <details
                  key={faq.q}
                  className="group overflow-hidden rounded-xl border border-secondary-200 bg-white"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-sm font-semibold text-secondary-900 sm:text-base [&::-webkit-details-marker]:hidden">
                    <span>{faq.q}</span>
                    <ChevronRight
                      className="h-4 w-4 shrink-0 text-secondary-400 transition-transform duration-150 group-open:rotate-90 group-open:text-primary-700"
                      aria-hidden="true"
                    />
                  </summary>
                  <div className="border-t border-secondary-100 px-5 pb-5 pt-4 text-sm leading-relaxed text-secondary-600">
                    {faq.a}
                  </div>
                </details>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="border-t border-secondary-200 bg-white py-14 sm:py-16">
        <div className="container">
          <div className="flex flex-col items-start justify-between gap-6 rounded-2xl bg-primary-900 px-6 py-10 sm:px-10 lg:flex-row lg:items-center lg:px-14">
            <div className="max-w-xl">
              <h2 className="font-display text-3xl font-semibold tracking-tight text-white">
                Ready to get started?
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-primary-100 sm:text-base">
                Browse verified physicians, compare clinic schedules and fees, and manage your
                visits in one place.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <Button asChild size="lg" className="bg-white font-semibold text-primary-900 hover:bg-primary-50">
                <Link href="/doctors">Find Doctors Now</Link>
              </Button>
              <Link
                href="/auth/register"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-primary-100 underline-offset-4 hover:text-white hover:underline"
              >
                Create account
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}