'use client'

import * as React from 'react'
import { usePathname } from 'next/navigation'

const STORAGE_KEY = 'mydoctor:navigation-stack'
const MAX_ENTRIES = 40

type NavigationHistoryValue = {
  canGoBack: boolean
}

const NavigationHistoryContext = React.createContext<NavigationHistoryValue>({
  canGoBack: false,
})

function readStack(): string[] {
  if (typeof window === 'undefined') return []
  try {
    const parsed = JSON.parse(window.sessionStorage.getItem(STORAGE_KEY) || '[]')
    if (!Array.isArray(parsed)) return []
    return parsed.filter((entry): entry is string => typeof entry === 'string')
  } catch {
    return []
  }
}

export function hasInternalNavigationHistory(): boolean {
  return readStack().length > 1
}

export function NavigationHistoryProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const [stack, setStack] = React.useState<string[]>([])

  React.useEffect(() => {
    if (!pathname) return

    const stored = readStack()
    let next: string[]

    if (stored.length === 0) {
      next = [pathname]
    } else {
      const last = stored[stored.length - 1]
      const previous = stored[stored.length - 2]

      if (last === pathname) {
        next = stored
      } else if (previous === pathname) {
        next = stored.slice(0, -1)
      } else {
        next = [...stored, pathname]
      }
    }

    if (next.length > MAX_ENTRIES) {
      next = next.slice(-MAX_ENTRIES)
    }

    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      // Storage can be unavailable (private mode, quota) — navigation still works.
    }
    setStack(next)
  }, [pathname])

  const value = React.useMemo<NavigationHistoryValue>(
    () => ({ canGoBack: stack.length > 1 }),
    [stack.length]
  )

  return (
    <NavigationHistoryContext.Provider value={value}>
      {children}
    </NavigationHistoryContext.Provider>
  )
}

export function useNavigationHistory(): NavigationHistoryValue {
  return React.useContext(NavigationHistoryContext)
}
