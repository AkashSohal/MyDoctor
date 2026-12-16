'use client'

import * as React from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { SearchPanel, SearchPanelSpecialty } from './SearchPanel'
import { DoctorVisual, FeaturedDoctor } from './DoctorVisual'
import { ArrowRight, ShieldCheck } from 'lucide-react'

interface HeroSectionProps {
  specialties: SearchPanelSpecialty[]
  featuredDoctor?: FeaturedDoctor | null
}

export function HeroSection({ specialties, featuredDoctor }: HeroSectionProps) {
  const focusSearch = React.useCallback(() => {
    const input = document.getElementById('hero-doctor-search')
    if (input) {
      input.scrollIntoView({ behavior: 'smooth', block: 'center' })
      if (input instanceof HTMLInputElement) {
        window.setTimeout(() => input.focus({ preventScroll: true }), 280)
      }
    }
  }, [])

  return (
    <section className="border-b border-secondary-200 bg-white">
      <div className="container pb-10 pt-8 sm:pb-12 sm:pt-10 lg:pb-14 lg:pt-12">
        <div className="grid items-stretch gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Left editorial column */}
          <div className="flex flex-col justify-center lg:col-span-7 lg:py-3">
            <p className="text-xs font-medium tracking-wide text-secondary-500">
              <span className="font-semibold text-primary-700">
                Guru Nanak Dev Engineering College, Bidar
              </span>
              <span className="mx-2 text-secondary-300" aria-hidden="true">·</span>
              <span>Dept. of Computer Science &amp; Engineering</span>
            </p>

            <h1 className="mt-4 font-display text-[2.45rem] font-semibold leading-[1.06] tracking-[-0.02em] text-secondary-900 sm:text-[3.15rem] lg:text-[3.75rem]">
              Find the right doctor,{' '}
              <span className="font-normal italic text-primary-700">right near you.</span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-secondary-600 sm:text-lg">
              Discover verified physicians and specialists, compare qualifications, fees, and
              published schedules side by side, and view your medical reports privately after
              every visit.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Button size="lg" onClick={focusSearch} className="h-11 px-6">
                Find a Doctor
              </Button>
              <Link
                href="/specialties"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-secondary-800 transition-colors duration-150 hover:text-primary-700"
              >
                Explore specialties
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-secondary-200 pt-5 text-xs font-medium text-secondary-600">
              <span className="inline-flex items-center gap-1.5 text-secondary-800">
                <ShieldCheck className="h-4 w-4 text-primary-700" aria-hidden="true" />
                Verified medical registration
              </span>
              <span className="text-secondary-300" aria-hidden="true">·</span>
              <span>Upfront consultation fees</span>
              <span className="text-secondary-300" aria-hidden="true">·</span>
              <span>Real patient reviews</span>
              <span className="text-secondary-300" aria-hidden="true">·</span>
              <span>Private doctor reports</span>
            </div>
          </div>

          {/* Right photography column */}
          <div className="lg:col-span-5">
            <DoctorVisual doctor={featuredDoctor} />
          </div>
        </div>

        {/* Unified horizontal search bar */}
        <SearchPanel specialties={specialties} className="mt-8 lg:mt-10" />
      </div>
    </section>
  )
}
