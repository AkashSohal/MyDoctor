import { Metadata } from 'next'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { TeamMemberCard } from '@/components/about/TeamMemberCard'
import { EditorialImage } from '@/components/common/EditorialImage'
import { ArrowRight } from 'lucide-react'

export const metadata: Metadata = {
  title: 'About MyDoctor | Find the Right Doctor Near You',
  description:
    'Learn about MyDoctor’s mission to help patients find verified specialists with transparent information and private medical reports.',
}

const values = [
  {
    index: '01',
    title: 'Trust & verification',
    description:
      'Every physician submits their medical registration number, council, and qualifications for review before a Verified mark appears on their profile.',
  },
  {
    index: '02',
    title: 'Patient first',
    description:
      'No paid promotions influence search rankings. Our Best Match scoring serves patients looking for relevant, accessible care.',
  },
  {
    index: '03',
    title: 'Real reviews only',
    description:
      'Only signed-in patients with completed appointments can leave reviews, and submissions are moderated to keep feedback authentic.',
  },
  {
    index: '04',
    title: 'Quality over volume',
    description:
      'Review count is weighed alongside star ratings so established, consistently rated clinicians are ranked fairly.',
  },
  {
    index: '05',
    title: 'Complete transparency',
    description:
      'Consultation fees, hospital affiliations, weekly availability schedules, and qualifications are presented clearly before booking.',
  },
  {
    index: '06',
    title: 'Smart matching',
    description:
      'Match scoring weighs specialty relevance (30%), ratings (20%), verification (15%), experience (15%), availability (10%), and distance (10%).',
  },
]

type TeamMember = {
  name: string
  initials: string
  usn?: string
  badge?: 'Team Leader' | 'Senior Guide'
}

const seniorGuide: TeamMember = {
  name: 'Prof. Netravati Sawale',
  initials: 'NS',
  badge: 'Senior Guide',
}

const team: TeamMember[] = [
  { name: 'Akashdeep Singh', initials: 'AS', usn: '3GN24CS009', badge: 'Team Leader' },
  { name: 'Simar Singh', initials: 'SS', usn: '3GN24CS146' },
  { name: 'Amrinder Kaur', initials: 'AK', usn: '3GN24CS017' },
  { name: 'Anshu Maria Zoya', initials: 'AZ', usn: '3GN24CS023' },
]

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-secondary-50">
      {/* Hero */}
      <section className="border-b border-secondary-200 bg-white">
        <div className="container py-14 sm:py-16 lg:py-20">
          <div className="max-w-3xl">
            <p className="eyebrow">Our story</p>
            <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight text-secondary-900 sm:text-5xl">
              Making healthcare{' '}
              <span className="font-normal italic text-primary-700">
                accessible &amp; transparent
              </span>
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-secondary-600 sm:text-lg">
              MyDoctor was built on a straightforward belief: finding a verified doctor should be
              clear, calm, and trustworthy. Built at Guru Nanak Dev Engineering College, Bidar, in
              the Department of Computer Science and Engineering.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-5">
              <Button asChild size="lg">
                <Link href="/doctors">Find a Doctor</Link>
              </Button>
              <Link
                href="/auth/register?role=doctor"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-secondary-800 transition-colors duration-150 hover:text-primary-700"
              >
                Join as a doctor
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Mission */}
      <section className="section bg-white">
        <div className="container">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="space-y-4 lg:col-span-6">
              <p className="eyebrow">Mission</p>
              <h2 className="font-display text-3xl font-semibold tracking-tight text-secondary-900">
                Nearby. Verified. Trusted.
              </h2>
              <p className="text-sm leading-relaxed text-secondary-600 sm:text-base">
                MyDoctor bridges the gap between patients and verified healthcare providers.
                Across India&apos;s busy clinical landscape, patients often struggle to confirm
                credentials, compare consultation fees, and keep track of follow-up reports.
              </p>
              <p className="text-sm leading-relaxed text-secondary-600 sm:text-base">
                We bring verified registration records, authentic completed-visit reviews,
                published clinic schedules, emergency contacts, and private doctor-to-patient
                medical reports together in one calm interface.
              </p>
            </div>

            <div className="lg:col-span-6">
              <EditorialImage
                src="/images/step_search_clinic_1797450686351.jpg"
                alt="Sunlit modern medical clinic reception area with minimalist stone counter"
                fallbackLabel="Nearby. Verified. Trusted."
                className="aspect-[16/10] w-full rounded-2xl border border-secondary-200"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Core Values */}
      <section className="section border-y border-secondary-200 bg-secondary-50">
        <div className="container">
          <div className="mb-10 max-w-2xl">
            <p className="eyebrow">Principles</p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-secondary-900">
              Our core values
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-secondary-600 sm:text-base">
              The standards that guide every search result, verification check, and patient record.
            </p>
          </div>

          <ol className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {values.map((value) => (
              <li
                key={value.index}
                className="rounded-xl border border-secondary-200 bg-white p-6"
              >
                <span className="font-mono text-xs font-medium text-primary-700">
                  {value.index}
                </span>
                <h3 className="mt-3 font-display text-xl font-semibold text-secondary-900">
                  {value.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-secondary-600">
                  {value.description}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Project Team */}
      <section className="section bg-white">
        <div className="container">
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <p className="eyebrow">Department of CSE · GNDEC Bidar</p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-secondary-900 sm:text-4xl">
              Project team
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-secondary-600 sm:text-base">
              Designed and developed at Guru Nanak Dev Engineering College, Bidar, Karnataka.
            </p>
          </div>

          <div className="mb-8 flex justify-center">
            <TeamMemberCard
              name={seniorGuide.name}
              initials={seniorGuide.initials}
              badge={seniorGuide.badge}
              featured
              className="w-full max-w-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {team.map((member) => (
              <TeamMemberCard
                key={member.name}
                name={member.name}
                initials={member.initials}
                usn={member.usn}
                badge={member.badge}
                className="mx-auto w-full max-w-sm sm:max-w-none"
              />
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="border-t border-secondary-200 bg-secondary-50 py-14 sm:py-16">
        <div className="container">
          <div className="flex flex-col items-start justify-between gap-6 rounded-2xl bg-primary-900 px-6 py-10 sm:px-10 lg:flex-row lg:items-center lg:px-14">
            <div className="max-w-xl">
              <h2 className="font-display text-3xl font-semibold tracking-tight text-white">
                Ready to find your doctor?
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-primary-100 sm:text-base">
                Search verified specialists near you, or register your clinic profile to start
                managing appointments and patient reports.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <Button asChild size="lg" className="bg-white font-semibold text-primary-900 hover:bg-primary-50">
                <Link href="/doctors">Find Doctors Now</Link>
              </Button>
              <Link
                href="/auth/register?role=doctor"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-primary-100 underline-offset-4 hover:text-white hover:underline"
              >
                Register as a doctor
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}