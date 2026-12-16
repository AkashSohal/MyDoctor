export const PLACEHOLDER_SUPABASE_URL = 'https://invalid.supabase.co'
export const PLACEHOLDER_SUPABASE_KEY = 'missing-publishable-key'

const MISSING_CONFIG_MESSAGE =
  'Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.'
const AUTH_UNAVAILABLE_MESSAGE =
  'Authentication is unavailable until Supabase is configured.'

function jsonResponse(
  body: unknown,
  status: number,
  extraHeaders?: Record<string, string>
): Response {
  return new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...extraHeaders,
    },
  })
}

function getHeader(headers: HeadersInit | undefined, name: string): string {
  if (!headers) return ''
  const target = name.toLowerCase()
  if (headers instanceof Headers) return headers.get(target) ?? ''
  if (Array.isArray(headers)) {
    const match = headers.find(([key]) => key.toLowerCase() === target)
    return match?.[1] ?? ''
  }
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === target) return value ?? ''
  }
  return ''
}

/**
 * Lightweight fail-fast fetch used only when Supabase env vars are missing so
 * pages and API routes render empty states immediately instead of hanging on
 * requests to https://invalid.supabase.co. Uses only Web APIs (Edge-safe).
 */
export function createMockSupabaseFetch(): typeof fetch {
  return async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const rawUrl =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url
    const method = (
      init?.method ??
      (typeof Request !== 'undefined' && input instanceof Request ? input.method : 'GET')
    ).toUpperCase()
    const accept =
      getHeader(init?.headers, 'accept') ||
      (typeof Request !== 'undefined' && input instanceof Request
        ? input.headers.get('accept') ?? ''
        : '')

    let pathname = ''
    try {
      pathname = new URL(rawUrl).pathname
    } catch {
      pathname = rawUrl
    }

    if (pathname.startsWith('/rest/v1/')) {
      if (method === 'GET' || method === 'HEAD') {
        if (accept.includes('application/vnd.pgrst.object+json')) {
          return jsonResponse(
            {
              code: 'PGRST116',
              details: 'The result contains 0 rows',
              hint: null,
              message: 'JSON object requested, multiple (or no) rows returned',
            },
            406
          )
        }
        return jsonResponse(method === 'HEAD' ? null : [], 200, {
          'Content-Range': '*/0',
        })
      }

      return jsonResponse(
        { code: 'SERVICE_UNAVAILABLE', message: MISSING_CONFIG_MESSAGE },
        503
      )
    }

    if (pathname.startsWith('/auth/v1/')) {
      if (pathname.endsWith('/logout')) {
        return new Response(null, { status: 204 })
      }
      if (pathname.endsWith('/user') && method === 'GET') {
        return jsonResponse(
          { code: 'not_authenticated', message: 'Not authenticated.' },
          401
        )
      }
      return jsonResponse(
        {
          error: 'service_unavailable',
          error_description: AUTH_UNAVAILABLE_MESSAGE,
          msg: AUTH_UNAVAILABLE_MESSAGE,
        },
        400
      )
    }

    return jsonResponse(
      { error: 'ServiceUnavailable', message: MISSING_CONFIG_MESSAGE },
      503
    )
  }
}
