'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ShieldCheck, MapPin, Mail } from 'lucide-react'

const footerLinks = {
  explore: [
    { name: 'Home', href: '/' },
    { name: 'Find Doctors', href: '/doctors' },
    { name: 'Specialties', href: '/specialties' },
    { name: 'Hospitals & Clinics', href: '/hospitals' },
    { name: 'How It Works', href: '/how-it-works' },
    { name: 'Emergency Assistance', href: '/emergency' },
  ],
  forDoctors: [
    { name: 'Register as Doctor', href: '/auth/register?role=doctor' },
    { name: 'Doctor Dashboard', href: '/dashboard/doctor' },
    { name: 'Verification Process', href: '/how-it-works#verification' },
  ],
  platform: [
    { name: 'About MyDoctor', href: '/about' },
    { name: 'Patient Dashboard', href: '/dashboard/patient' },
    { name: 'Sign In', href: '/auth/login' },
    { name: 'Create Account', href: '/auth/register' },
  ],
}

export function Footer({ year: serverYear }: { year?: number }) {
  const [year, setYear] = useState(serverYear ?? new Date().getFullYear())

  useEffect(() => {
    const currentYear = new Date().getFullYear()
    setYear((prev) => (prev === currentYear ? prev : currentYear))
  }, [])

  return (
    <footer className="border-t border-secondary-800 bg-secondary-950 text-secondary-300 print:hidden">
      <div className="mx-auto max-w-[1200px] px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-8">
          {/* Brand & institutional attribution */}
          <div className="space-y-5 lg:col-span-5">
            <Link
              href="/"
              aria-label="MyDoctor Home"
              className="inline-block font-display text-2xl font-semibold tracking-tight text-white transition-colors duration-150 hover:text-primary-200"
            >
              MyDoctor
            </Link>
            <p className="max-w-sm text-sm leading-relaxed text-secondary-300">
              Explore verified physicians and specialists, review transparent qualifications,
              fees, and hospital schedules, and receive medical reports securely after your visit.
            </p>

            <div className="space-y-2.5 pt-1 text-sm text-secondary-400">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary-400" aria-hidden="true" />
                <span>Verified status is displayed only after medical registration details are reviewed.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary-400" aria-hidden="true" />
                <span>
                  Guru Nanak Dev Engineering College, Bidar, Karnataka · Dept. of CSE
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-primary-400" aria-hidden="true" />
                <a
                  href="mailto:support@mydoctor.com"
                  className="text-secondary-300 transition-colors duration-150 hover:text-white hover:underline underline-offset-4"
                >
                  support@mydoctor.com
                </a>
              </div>
            </div>
          </div>

          {/* 3 clean link columns */}
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-7 lg:pl-8">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-secondary-400">
                Explore
              </h3>
              <ul className="mt-4 space-y-2.5">
                {footerLinks.explore.map((link) => (
                  <li key={link.name}>
                    <Link
                      href={link.href}
                      className="text-sm text-secondary-300 transition-colors duration-150 hover:text-white hover:underline underline-offset-4"
                    >
                      {link.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-secondary-400">
                For Doctors
              </h3>
              <ul className="mt-4 space-y-2.5">
                {footerLinks.forDoctors.map((link) => (
                  <li key={link.name}>
                    <Link
                      href={link.href}
                      className="text-sm text-secondary-300 transition-colors duration-150 hover:text-white hover:underline underline-offset-4"
                    >
                      {link.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="col-span-2 sm:col-span-1">
              <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-secondary-400">
                Platform
              </h3>
              <ul className="mt-4 space-y-2.5">
                {footerLinks.platform.map((link) => (
                  <li key={link.name}>
                    <Link
                      href={link.href}
                      className="text-sm text-secondary-300 transition-colors duration-150 hover:text-white hover:underline underline-offset-4"
                    >
                      {link.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-12 flex flex-col gap-3 border-t border-secondary-800/90 pt-8 md:flex-row md:items-center md:justify-between">
          <p className="text-xs text-secondary-400">
            © {year} MyDoctor. All rights reserved.
          </p>
          <p className="max-w-xl text-xs leading-relaxed text-secondary-400 md:text-right">
            MyDoctor is a doctor discovery, appointment, and record-sharing platform and does not
            provide medical advice, diagnosis, or treatment. In an emergency, contact local
            emergency services immediately.
          </p>
        </div>
      </div>
    </footer>
  )
}
