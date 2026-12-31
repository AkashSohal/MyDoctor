import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { UserRound } from 'lucide-react'

export const metadata: Metadata = {
  title: 'MyDoctor — Your Health, Our Priority',
  description:
    'Connecting patients with nearby doctors and hospitals through a smarter healthcare discovery and comparison platform.',
}

const teamMembers = [
  { name: 'Akashdeep Singh', usn: '3GN24CS009' },
  { name: 'Simar Singh', usn: '3GN24CS146' },
  { name: 'Amrinder Kaur', usn: '3GN24CS017' },
  { name: 'Anushu Maria Zoya', usn: '3GN24CS023' },
]

export default function HomePage() {
  return (
    <div className="relative min-h-screen overflow-hidden bg-[#FCFDFB] text-[#263B30]">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(ellipse_at_top,_rgba(238,243,234,0.95),_transparent_68%)]"
        aria-hidden="true"
      />

      <div className="relative mx-auto w-full max-w-4xl px-5 pb-12 pt-6 sm:px-8 sm:pb-16 sm:pt-9 lg:px-10 lg:pb-20 lg:pt-10">
        {/* College header */}
        <header className="pb-6 sm:pb-8">
          <div className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-4 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-x-6 lg:gap-x-10">
            <Image
              src="/images/gndec-logo.png"
              alt="Guru Nanak Dev Engineering College logo"
              width={327}
              height={360}
              priority
              className="col-start-1 row-start-1 h-14 w-auto sm:h-[72px] lg:h-20"
            />

            <div className="col-span-2 row-start-2 text-center sm:col-span-1 sm:col-start-2 sm:row-start-1">
              <p className="font-serif text-[1.15rem] font-semibold leading-tight tracking-tight text-[#24583B] sm:text-2xl lg:text-[1.85rem]">
                Guru Nanak Dev Engineering College
              </p>
              <p className="mt-1.5 text-[10px] font-medium uppercase tracking-[0.22em] text-[#777777] sm:mt-2 sm:text-[11px]">
                Bidar, Karnataka
              </p>
              <p className="mt-1 text-[11px] font-medium leading-snug text-[#3E7654] sm:mt-1.5 sm:text-sm">
                Department of Computer Science and Engineering
              </p>
            </div>

            <div className="col-start-2 row-start-1 flex flex-col items-end justify-self-end sm:col-start-3">
              <div className="flex items-center gap-2 sm:gap-3">
                <Image
                  src="/images/naac-logo.png"
                  alt="NAAC accreditation logo"
                  width={100}
                  height={100}
                  className="h-10 w-10 object-contain sm:h-12 sm:w-12 lg:h-14 lg:w-14"
                />
                <Image
                  src="/images/nba-logo.png"
                  alt="NBA accreditation logo"
                  width={112}
                  height={55}
                  className="h-6 w-auto object-contain sm:h-7 lg:h-8"
                />
              </div>
              <p className="mt-1 text-right text-[7px] font-semibold uppercase tracking-[0.14em] text-[#777777] sm:text-[8px] lg:text-[9px]">
                NAAC A+ &middot; NBA Accredited
              </p>
            </div>
          </div>

          <div className="mt-6 h-px w-full bg-gradient-to-r from-transparent via-[#24583B]/15 to-transparent sm:mt-8" />
        </header>

        {/* Welcome section */}
        <section className="pb-9 pt-5 text-center sm:pb-12 sm:pt-8 lg:pb-14 lg:pt-10">
          <h1 className="font-serif text-[2.3rem] font-semibold leading-[1.1] tracking-tight text-[#24583B] sm:text-5xl lg:text-[3.75rem]">
            Welcome to MyDoctor
          </h1>
          <p className="mt-3 text-sm font-bold uppercase tracking-[0.18em] text-[#3E7654] sm:mt-4 sm:text-base">
            Your Health, Our Priority
          </p>
          <p className="mx-auto mt-4 max-w-[620px] text-sm leading-relaxed text-[#777777] sm:mt-5 sm:text-base lg:text-[1.05rem] lg:leading-8">
            Connecting patients with nearby doctors and hospitals through a smarter healthcare
            discovery and comparison platform.
          </p>
        </section>

        {/* Project team & guide */}
        <section
          aria-labelledby="project-team-heading"
          className="rounded-[1.75rem] border border-[#24583B]/5 bg-[#EEF3EA] px-4 py-8 shadow-[0_22px_60px_-38px_rgba(36,88,59,0.45)] sm:rounded-[2rem] sm:px-8 sm:py-10 lg:px-12 lg:py-12"
        >
          <div className="text-center">
            <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#3E7654] sm:text-xs">
              Project Team
            </p>
            <h2
              id="project-team-heading"
              className="mt-2 font-serif text-[1.75rem] font-semibold leading-tight tracking-tight text-[#24583B] sm:mt-3 sm:text-4xl lg:text-[2.65rem]"
            >
              Team MyDoctor
            </h2>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:mt-8 sm:gap-5 lg:grid-cols-4">
            {teamMembers.map((member) => (
              <article
                key={member.usn}
                className="group flex h-full flex-col items-center justify-start rounded-2xl bg-white px-3 py-5 text-center shadow-[0_10px_30px_-22px_rgba(36,88,59,0.55)] ring-1 ring-[#24583B]/5 transition-all duration-300 ease-out hover:-translate-y-1.5 hover:shadow-[0_20px_35px_-20px_rgba(36,88,59,0.45)] sm:px-4 sm:py-7"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#EEF3EA] text-[#24583B] ring-1 ring-[#24583B]/10 transition-colors duration-300 group-hover:bg-[#24583B] group-hover:text-white sm:h-14 sm:w-14">
                  <UserRound className="h-5 w-5 sm:h-7 sm:w-7" strokeWidth={1.8} aria-hidden="true" />
                </div>
                <h3 className="mt-3 text-[13px] font-bold leading-snug text-[#263B30] sm:mt-4 sm:text-base">
                  {member.name}
                </h3>
                <p className="mt-2 inline-flex items-center rounded-md bg-[#F5F8F2] px-1.5 py-0.5 font-mono text-[9px] font-medium tracking-wide text-[#777777] sm:px-2.5 sm:py-1 sm:text-xs">
                  USN: {member.usn}
                </p>
              </article>
            ))}
          </div>

          <div className="my-7 flex items-center gap-3 sm:my-9" aria-hidden="true">
            <span className="h-px flex-1 bg-[#24583B]/10" />
            <span className="h-1.5 w-1.5 rotate-45 rounded-[1px] bg-[#3E7654]/30" />
            <span className="h-px flex-1 bg-[#24583B]/10" />
          </div>

          <div className="text-center">
            <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#3E7654] sm:text-xs">
              Project Guide
            </p>
            <p className="mt-2 font-serif text-xl font-bold leading-tight text-[#24583B] sm:mt-3 sm:text-2xl lg:text-[1.75rem]">
              Netravati Sawale
            </p>
          </div>
        </section>

        {/* Get started */}
        <div className="mt-8 flex justify-center sm:mt-10 lg:mt-12">
          <Link
            href="/auth/login"
            className="group inline-flex items-center justify-center gap-2.5 rounded-full bg-[#24583B] px-8 py-3.5 text-sm font-bold text-white shadow-[0_16px_32px_-16px_rgba(36,88,59,0.9)] transition-all duration-300 ease-out hover:-translate-y-0.5 hover:bg-[#3E7654] hover:shadow-[0_20px_38px_-16px_rgba(36,88,59,0.75)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3E7654] focus-visible:ring-offset-2 sm:px-10 sm:py-4 sm:text-base"
          >
            Get Started
            <span className="text-base transition-transform duration-300 group-hover:translate-x-1 sm:text-lg" aria-hidden="true">
              &rarr;
            </span>
          </Link>
        </div>
      </div>
    </div>
  )
}
