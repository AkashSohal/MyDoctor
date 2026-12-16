import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'

export type TeamMemberBadge = 'Team Leader' | 'Senior Guide'

export interface TeamMemberCardProps {
  name: string
  initials: string
  usn?: string
  badge?: TeamMemberBadge
  featured?: boolean
  className?: string
}

export function TeamMemberCard({
  name,
  initials,
  usn,
  badge,
  featured = false,
  className,
}: TeamMemberCardProps) {
  return (
    <Card
      className={cn(
        'h-full text-center transition-colors duration-150 hover:border-secondary-300',
        featured ? 'border-primary-200 bg-primary-50/35' : 'bg-white',
        className
      )}
    >
      <CardContent
        className={cn(
          'flex h-full flex-col items-center justify-center',
          featured ? 'px-8 py-9' : 'px-6 py-7'
        )}
      >
        <div
          aria-hidden="true"
          className={cn(
            'mb-5 flex items-center justify-center rounded-full font-display font-semibold tracking-tight',
            featured
              ? 'h-20 w-20 bg-primary-900 text-2xl text-white'
              : 'h-16 w-16 border border-secondary-200 bg-secondary-50 text-lg text-primary-800'
          )}
        >
          {initials}
        </div>

        <h3
          className={cn(
            'font-display font-semibold leading-snug text-secondary-900',
            featured ? 'text-2xl' : 'text-lg'
          )}
        >
          {name}
        </h3>

        {badge && (
          <p className="mt-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-primary-700">
            {badge}
          </p>
        )}

        {usn && (
          <p className="mt-2 font-mono text-xs text-secondary-500">
            {usn}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
