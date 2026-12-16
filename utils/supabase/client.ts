import { createBrowserClient } from "@supabase/ssr";
import {
  PLACEHOLDER_SUPABASE_KEY,
  PLACEHOLDER_SUPABASE_URL,
  createMockSupabaseFetch,
} from "./mock";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

let warnedMissingConfig = false;

function warnMissingConfig() {
  if (warnedMissingConfig) return;
  warnedMissingConfig = true;
  console.warn(
    "[MyDoctor] Supabase environment variables are missing (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY). Using offline mock fallback until they are set in .env.local."
  );
}

export const createClient = () => {
  if (!supabaseUrl || !supabaseKey) {
    warnMissingConfig();
    return createBrowserClient(PLACEHOLDER_SUPABASE_URL, PLACEHOLDER_SUPABASE_KEY, {
      global: { fetch: createMockSupabaseFetch() },
    });
  }

  return createBrowserClient(supabaseUrl, supabaseKey);
};
