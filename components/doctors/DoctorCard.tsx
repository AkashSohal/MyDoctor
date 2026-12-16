'use client'

import * as React from 'react'
import { formatDistance } from '@/lib/utils'
import { RatingStars } from '@/components/common/RatingStars'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Avatar } from '@/components/ui/avatar'
import {
  MapPin,
  Star,
  BadgeCheck,
  Phone,
  Calendar,
  ArrowRight,
  GitCompare,
  Building2,
} from 'lucide-react'
import { Doctor } from '@/lib/types'
import {
  formatExperienceYears,
  formatDoctorName,
  getDoctorDescription,
  getSpecializationName,
  getNextAvailableSlot,
  isAvailableToday,
} from '@/lib/utils/doctor'

interface DoctorCardProps {
  doctor: Doctor
  userLocation?: { latitude: number; longitude: number } | { lat: number; lng: number } | null
  onViewProfile?: () => void
  onViewAvailability?: () => void
  onGetDirections?: () => void
  onCall?: () => void
  onBookAppointment?: () => void
  onCompare?: () => void
  showCompare?: boolean
  compared?: boolean
  variant?: 'default' | 'compact' | 'map'
}

export function DoctorCard({
  doctor,
  onViewProfile,
  onViewAvailability,
  onGetDirections,
  onCall,
  onBookAppointment,
  onCompare,
  showCompare = false,
  compared = false,
  variant = 'default',
}: DoctorCardProps) {
  const distance = doctor.distance_km
  const matchScore = doctor.match_score

  const specializationName = getSpecializationName(doctor)
  const description = getDoctorDescription(doctor)
  const experienceLabel = formatExperienceYears(doctor.experience_years)

  const availableToday = isAvailableToday(doctor.availability)
  const nextSlot = React.useMemo(
    () => getNextAvailableSlot(doctor.availability),
    [doctor.availability]
  )

  if (variant === 'compact') {
    return (
      <div className="group flex items-center gap-3 rounded-xl border border-secondary-200 bg-white p-3 transition-colors duration-150 hover:border-secondary-300">
        <Avatar src={doctor.photo_url} fallback={doctor.full_name} size="md" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h3 className="truncate text-sm font-semibold text-secondary-900">
              {formatDoctorName(doctor.full_name)}
            </h3>
            {doctor.verification_status === 'verified' && (
              <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-primary-700" aria-label="Verified" />
            )}
          </div>
          <p className="truncate text-xs text-secondary-500">{specializationName}</p>
          <div className="mt-1 flex items-center gap-2 text-xs tabular-nums text-secondary-500">
            {doctor.rating_average > 0 && (
              <span className="inline-flex items-center gap-1 text-secondary-700">
                <Star className="h-3 w-3 fill-amber-500 text-amber-500" aria-hidden="true" />
                {doctor.rating_average.toFixed(1)} ({doctor.rating_count})
              </span>
            )}
            {distance != null && (
              <>
                {doctor.rating_average > 0 && <span className="text-secondary-300">·</span>}
                <span>{formatDistance(distance)}</span>
              </>
            )}
          </div>
        </div>
        {onViewProfile && (
          <Button variant="ghost" size="sm" onClick={onViewProfile}>
            View
          </Button>
        )}
      </div>
    )
  }

  if (variant === 'map') {
    return (
      <div className="w-64 p-3">
        <div className="flex items-start gap-2.5">
          <Avatar src={doctor.photo_url} fallback={doctor.full_name} size="md" />
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-sm font-semibold text-secondary-900">
              {formatDoctorName(doctor.full_name)}
            </h3>
            <p className="truncate text-xs text-secondary-500">{specializationName}</p>
            <div className="mt-1 flex items-center gap-2 text-xs tabular-nums text-secondary-500">
              {doctor.rating_average > 0 && (
                <span className="inline-flex items-center gap-1 text-secondary-700">
                  <Star className="h-3 w-3 fill-amber-500 text-amber-500" aria-hidden="true" />
                  {doctor.rating_average.toFixed(1)}
                </span>
              )}
              {distance != null && (
                <>
                  {doctor.rating_average > 0 && <span className="text-secondary-300">·</span>}
                  <span>{formatDistance(distance)}</span>
                </>
              )}
            </div>
          </div>
        </div>
        {matchScore != null && (
          <p className="mt-2 text-xs font-medium tabular-nums text-primary-700">
            {matchScore}% match
          </p>
        )}
        <div className="mt-3 flex gap-2">
          {onViewProfile && (
            <Button variant="outline" size="sm" className="flex-1" onClick={onViewProfile}>
              Profile
            </Button>
          )}
          {onGetDirections && (
            <Button variant="default" size="sm" className="flex-1" onClick={onGetDirections}>
              Directions
            </Button>
          )}
        </div>
      </div>
    )
  }

  const metaItems: string[] = [specializationName]
  if (doctor.qualifications && doctor.qualifications.length > 0) {
    metaItems.push(doctor.qualifications.join(', '))
  }
  if (experienceLabel) {
    metaItems.push(experienceLabel)
  }

  return (
    <Card className="group transition-colors duration-150 hover:border-secondary-300">
      <CardContent className="p-5 sm:p-6">
        <div className="flex items-start gap-4 sm:gap-5">
          <Avatar
            src={doctor.photo_url}
            fallback={doctor.full_name}
            size="xl"
            className="shrink-0 ring-1 ring-secondary-200"
          />

          <div className="min-w-0 flex-1">
            {/* Header row: name + fee */}
            <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <h3 className="font-display text-xl font-semibold leading-snug text-secondary-900">
                    {formatDoctorName(doctor.full_name)}
                  </h3>
                  {doctor.verification_status === 'verified' && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-primary-700">
                      <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      Verified
                    </span>
                  )}
                  {doctor.verification_status === 'pending' && (
                    <span className="text-xs font-medium text-amber-700">
                      Verification pending
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-sm text-secondary-600">{metaItems.join(' · ')}</p>
              </div>

              {doctor.consultation_fee != null && (
                <div className="shrink-0 sm:text-right">
                  <p className="text-base font-semibold tabular-nums text-secondary-900">
                    ₹{Number(doctor.consultation_fee).toLocaleString('en-IN')}
                  </p>
                  <p className="text-[11px] text-secondary-500">Consultation</p>
                </div>
              )}
            </div>

            {/* Rating, match, availability, distance — unboxed inline line */}
            <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-secondary-600">
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <RatingStars rating={doctor.rating_average} size="sm" showValue maxRating={5} />
                <span className="text-secondary-500">
                  ({doctor.rating_count} {doctor.rating_count === 1 ? 'review' : 'reviews'})
                </span>
              </span>

              {availableToday && (
                <>
                  <span className="text-secondary-300" aria-hidden="true">·</span>
                  <span className="font-semibold text-emerald-700">Available today</span>
                </>
              )}

              {nextSlot && !availableToday && (
                <>
                  <span className="text-secondary-300" aria-hidden="true">·</span>
                  <span className="tabular-nums text-secondary-700">Next: {nextSlot}</span>
                </>
              )}

              {distance != null && (
                <>
                  <span className="text-secondary-300" aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <MapPin className="h-3 w-3 text-secondary-400" aria-hidden="true" />
                    {formatDistance(distance)}
                  </span>
                </>
              )}

              {matchScore != null && (
                <>
                  <span className="text-secondary-300" aria-hidden="true">·</span>
                  <span className="font-medium tabular-nums text-primary-700">
                    {matchScore}% match
                  </span>
                </>
              )}
            </div>

            {/* Hospitals */}
            {doctor.hospitals && doctor.hospitals.length > 0 && (
              <p className="mt-2.5 flex items-center gap-1.5 text-xs text-secondary-500">
                <Building2 className="h-3.5 w-3.5 shrink-0 text-secondary-400" aria-hidden="true" />
                <span className="truncate">
                  {doctor.hospitals
                    .slice(0, 2)
                    .map((h) => h.name)
                    .join(', ')}
                  {doctor.hospitals.length > 2 && ` +${doctor.hospitals.length - 2} more`}
                </span>
              </p>
            )}

            {/* Description */}
            <p className="mt-2.5 line-clamp-2 text-sm leading-relaxed text-secondary-600">
              {description}
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-secondary-100 pt-4">
          {onViewProfile && (
            <Button variant="outline" size="sm" onClick={onViewProfile}>
              View Profile
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          )}
          {onViewAvailability && (
            <Button variant="outline" size="sm" onClick={onViewAvailability}>
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              Availability
            </Button>
          )}
          {onGetDirections && (
            <Button variant="ghost" size="sm" onClick={onGetDirections}>
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              Directions
            </Button>
          )}
          {onCall && (
            <Button variant="ghost" size="sm" onClick={onCall}>
              <Phone className="h-3.5 w-3.5" aria-hidden="true" />
              Call
            </Button>
          )}

          <div className="ml-auto flex flex-wrap items-center gap-2">
            {showCompare && onCompare && (
              <Button
                variant={compared ? 'secondary' : 'outline'}
                size="sm"
                onClick={onCompare}
                aria-pressed={compared}
              >
                <GitCompare className="h-3.5 w-3.5" aria-hidden="true" />
                {compared ? 'Added' : 'Compare'}
              </Button>
            )}
            {onBookAppointment && (
              <Button size="sm" onClick={onBookAppointment}>
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                Book Appointment
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
