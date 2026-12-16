import Link from 'next/link'
import { EditorialImage } from '@/components/common/EditorialImage'
import { BadgeCheck, CalendarClock, ArrowUpRight } from 'lucide-react'
import { formatDoctorName, formatExperienceYears } from '@/lib/utils/doctor'

export interface FeaturedDoctor {
  id: string
  fullName: string
  photoUrl?: string | null
  specialization?: string | null
  qualifications?: string[] | null
  experienceYears?: number | null
  consultationFee?: number | null
  verificationStatus?: string | null
  nextSlot?: { dayLabel: string; time: string } | null
}

export function DoctorVisual({ doctor }: { doctor?: FeaturedDoctor | null }) {
  const isVerified = doctor?.verificationStatus === 'verified'

  const metaParts: string[] = []
  if (doctor?.qualifications && doctor.qualifications.length > 0) {
    metaParts.push(doctor.qualifications[0])
  }
  if (doctor?.experienceYears != null && doctor.experienceYears > 0) {
    metaParts.push(formatExperienceYears(doctor.experienceYears))
  }
  if (doctor?.consultationFee != null) {
    metaParts.push(`₹${doctor.consultationFee.toLocaleString('en-IN')}`)
  }

  return (
    <EditorialImage
      src="/images/hero_clinical_care_1797450686306.jpg"
      alt="Physician speaking calmly with a patient in a bright modern consultation room"
      priority
      fallbackLabel="Verified clinical care"
      className="aspect-[4/3] w-full rounded-2xl border border-secondary-200 sm:aspect-[16/10] lg:aspect-auto lg:h-full lg:min-h-[410px] lg:max-h-[460px]"
      imgClassName="object-cover object-[50%_22%]"
    >
      {doctor && (
        <Link
          href={`/doctors/${encodeURIComponent(doctor.id)}`}
          className="group absolute inset-x-0 bottom-0 flex flex-col justify-end bg-gradient-to-t from-secondary-950/90 via-secondary-950/55 to-transparent px-5 pb-4 pt-16 text-white transition-colors duration-150 focus-visible:outline-none"
        >
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="truncate font-display text-lg font-semibold leading-tight text-white">
                  {formatDoctorName(doctor.fullName)}
                </p>
                {isVerified && (
                  <BadgeCheck
                    className="h-4 w-4 shrink-0 text-primary-300"
                    aria-label="Verified doctor"
                  />
                )}
              </div>
              <p className="mt-0.5 truncate text-xs text-secondary-200">
                {doctor.specialization || 'Specialist'}
                {metaParts.length > 0 && (
                  <span className="tabular-nums text-secondary-300">
                    {' · '}
                    {metaParts.join(' · ')}
                  </span>
                )}
              </p>
              {doctor.nextSlot && (
                <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium tabular-nums text-primary-200">
                  <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                  Next slot: {doctor.nextSlot.dayLabel}, {doctor.nextSlot.time}
                </p>
              )}
            </div>
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-white transition-colors duration-150 group-hover:bg-white group-hover:text-secondary-900">
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
        </Link>
      )}
    </EditorialImage>
  )
}
