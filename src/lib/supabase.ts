import { createClient } from "@supabase/supabase-js";

// The publishable key is designed for browser use. Data access is protected by RLS.
// Environment variables override these public defaults when configured.
const supabaseUrl =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined) ||
  "https://tsjnjsqpjxeozdahxsgn.supabase.co";

const supabaseAnonKey =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ||
  "sb_publishable_w5JtIHSL7OfNv84s6DnN2A_W-Iju6ay";

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
