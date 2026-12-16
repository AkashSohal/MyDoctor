export interface PlatformStats {
  verifiedDoctors?: number | null
  hospitals?: number | null
  specialties?: number | null
}

export function StatsBar({ stats }: { stats: PlatformStats | null }) {
  if (!stats) return null

  const items = [
    {
      key: 'doctors',
      label: 'Verified doctors',
      value: stats.verifiedDoctors,
    },
    {
      key: 'hospitals',
      label: 'Hospitals & clinics',
      value: stats.hospitals,
    },
    {
      key: 'specialties',
      label: 'Medical specialties',
      value: stats.specialties,
    },
  ].filter((item) => typeof item.value === 'number' && item.value > 0)

  if (items.length === 0) return null

  return (
    <section className="border-b border-secondary-200 bg-secondary-50" aria-label="Directory summary">
      <div className="container">
        <dl
          className={`grid grid-cols-1 divide-y divide-secondary-200 sm:divide-x sm:divide-y-0 ${
            items.length === 3
              ? 'sm:grid-cols-3'
              : items.length === 2
                ? 'sm:grid-cols-2'
                : 'sm:grid-cols-1'
          }`}
        >
          {items.map((item) => (
            <div
              key={item.key}
              className="flex items-baseline justify-between gap-4 py-5 sm:flex-col sm:items-start sm:justify-start sm:gap-1 sm:px-6 sm:py-7 first:sm:pl-0 last:sm:pr-0"
            >
              <dd className="font-display text-3xl font-semibold tabular-nums tracking-tight text-secondary-900 sm:text-4xl">
                {item.value?.toLocaleString('en-IN')}
              </dd>
              <dt className="text-xs font-semibold uppercase tracking-[0.12em] text-secondary-500">
                {item.label}
              </dt>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}
