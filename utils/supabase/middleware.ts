import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import {
  PLACEHOLDER_SUPABASE_KEY,
  PLACEHOLDER_SUPABASE_URL,
  createMockSupabaseFetch,
} from "./mock";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export function createClient(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const isConfigured = Boolean(supabaseUrl && supabaseKey);
  const supabase = createServerClient(
    supabaseUrl || PLACEHOLDER_SUPABASE_URL,
    supabaseKey || PLACEHOLDER_SUPABASE_KEY,
    {
      ...(isConfigured ? {} : { global: { fetch: createMockSupabaseFetch() } }),
      cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  return { supabase, supabaseResponse };
}
