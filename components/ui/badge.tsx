'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'info' | 'outline'
  size?: 'sm' | 'md' | 'lg'
}

const badgeVariants = {
  default: 'bg-primary-50 text-primary-800 border border-primary-200/80',
  success: 'bg-emerald-50 text-emerald-800 border border-emerald-200/80',
  warning: 'bg-amber-50 text-amber-800 border border-amber-200/80',
  danger: 'bg-red-50 text-red-800 border border-red-200/80',
  info: 'bg-sky-50 text-sky-800 border border-sky-200/80',
  outline: 'border border-secondary-300 text-secondary-700 bg-white',
}

const sizeVariants = {
  sm: 'px-1.5 py-0.5 text-[11px]',
  md: 'px-2 py-0.5 text-xs',
  lg: 'px-2.5 py-1 text-xs',
}

const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant = 'default', size = 'md', children, ...props }, ref) => (
    <span
      ref={ref}
      className={cn(
        'inline-flex items-center gap-1 rounded-md font-medium leading-tight whitespace-nowrap',
        badgeVariants[variant],
        sizeVariants[size],
        className
      )}
      {...props}
    >
      {children}
    </span>
  )
)
Badge.displayName = 'Badge'

export { Badge }