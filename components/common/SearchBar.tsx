'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Search, MapPin, Loader2, Crosshair } from 'lucide-react'
import { EXAMPLE_SEARCHES } from '@/lib/constants'

interface SearchBarProps {
  value: string
  onChange: (value: string) => void
  onSearch: (query?: string) => void
  placeholder?: string
  location?: { latitude: number; longitude: number } | { lat: number; lng: number } | null
  onUseLocation: () => void
  loading?: boolean
  className?: string
  compact?: boolean
}

export function SearchBar({
  value,
  onChange,
  onSearch,
  placeholder = 'Search doctor, specialty, or hospital',
  location,
  onUseLocation,
  loading,
  className,
  compact = false,
}: SearchBarProps) {
  const [showSuggestions, setShowSuggestions] = React.useState(false)

  const handleSelectSuggestion = (search: string) => {
    onChange(search)
    setShowSuggestions(false)
    onSearch(search)
  }

  return (
    <div className={cn('relative w-full', compact ? 'max-w-xl' : 'max-w-3xl', className)}>
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-secondary-400">
            <Search className="h-4 w-4" aria-hidden="true" />
          </div>
          <input
            type="text"
            value={value}
            onChange={(e) => {
              onChange(e.target.value)
              setShowSuggestions(true)
            }}
            onFocus={() => setShowSuggestions(true)}
            onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                setShowSuggestions(false)
                onSearch()
              }
            }}
            placeholder={placeholder}
            aria-label={placeholder}
            className={cn(
              'flex h-10 w-full rounded-lg border border-secondary-300 bg-white pl-10 pr-3 text-sm text-secondary-900 placeholder:text-secondary-400 transition-colors duration-150',
              'hover:border-secondary-400 focus:border-primary-600 focus:outline-none focus:ring-2 focus:ring-primary-600/20'
            )}
          />
        </div>
        {compact && (
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={onUseLocation}
            disabled={loading}
            title={location ? 'Update my location' : 'Use my current location'}
            aria-label={location ? 'Update my location' : 'Use my current location'}
            className={cn(
              'h-10 w-10 shrink-0',
              location ? 'border-primary-600 bg-primary-50 text-primary-700' : 'text-secondary-700'
            )}
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Crosshair className="h-4 w-4" aria-hidden="true" />
            )}
          </Button>
        )}
        <Button
          type="button"
          onClick={() => {
            setShowSuggestions(false)
            onSearch()
          }}
          className="h-10 px-4"
        >
          Search
        </Button>
      </div>

      {!compact && (
        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-secondary-500">
          <button
            type="button"
            onClick={onUseLocation}
            disabled={loading}
            className="inline-flex items-center gap-1 font-medium text-primary-700 transition-colors duration-150 hover:text-primary-800 disabled:opacity-50"
          >
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            {location ? 'Update location' : 'Use my location'}
          </button>
          <span className="hidden text-secondary-300 sm:inline" aria-hidden="true">·</span>
          {EXAMPLE_SEARCHES.slice(0, 4).map((search) => (
            <button
              key={search}
              type="button"
              onClick={() => handleSelectSuggestion(search)}
              className="text-secondary-600 transition-colors duration-150 hover:text-secondary-900 hover:underline underline-offset-2"
            >
              {search}
            </button>
          ))}
        </div>
      )}

      {showSuggestions && value && (
        <div className="absolute z-20 mt-1.5 w-full rounded-xl border border-secondary-200 bg-white p-1.5 shadow-soft">
          <p className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-secondary-500">
            Popular searches
          </p>
          {EXAMPLE_SEARCHES.map((search) => (
            <button
              key={search}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleSelectSuggestion(search)}
              className="w-full rounded-md px-2.5 py-2 text-left text-sm text-secondary-700 transition-colors duration-150 hover:bg-secondary-50 hover:text-secondary-900"
            >
              {search}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}