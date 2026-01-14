import { createClient } from "@supabase/supabase-js";

// --- Shared URL ---
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;

// --- Client-side (safe) ---
export function createBrowserSupabaseClient() {
  return createClient(supabaseUrl, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
}

// --- Server-side (secure) ---
export function createServerSupabaseClient() {
  return createClient(supabaseUrl, process.env.SUPABASE_SERVICE_ROLE_KEY!);
}
