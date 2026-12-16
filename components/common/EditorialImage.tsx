'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'
import { Stethoscope } from 'lucide-react'

export interface EditorialImageProps {
  src: string
  alt: string
  className?: string
  imgClassName?: string
  fallbackLabel?: string
  priority?: boolean
  children?: React.ReactNode
}

export function EditorialImage({
  src,
  alt,
  className,
  imgClassName,
  fallbackLabel,
  priority = false,
  children,
}: EditorialImageProps) {
  const [failed, setFailed] = React.useState(false)

  return (
    <div
      className={cn(
        'relative overflow-hidden bg-secondary-100',
        className
      )}
    >
      {failed ? (
        <div
          role="img"
          aria-label={alt}
          className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-primary-900 via-primary-800 to-secondary-900 p-8 text-center text-white/90"
        >
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-white/15 bg-white/10">
            <Stethoscope className="h-6 w-6 text-primary-200" aria-hidden="true" />
          </div>
          {fallbackLabel && (
            <p className="font-display text-lg font-normal tracking-tight text-white">
              {fallbackLabel}
            </p>
          )}
        </div>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding={priority ? 'sync' : 'async'}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={cn('block h-full w-full object-cover', imgClassName)}
        />
      )}
      {children}
    </div>
  )
}
