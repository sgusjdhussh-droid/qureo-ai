import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// قيم افتراضية لمشروع Supabase الحالي (publishable key آمن للنشر في المتصفح).
// لأي مشروع تاني حط القيم في .env.local — شوف .env.example
const url =
  import.meta.env.VITE_SUPABASE_URL ||
  'https://rwxfdtlsllzdgxrujcsb.supabase.co';
const anonKey =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  'sb_publishable_MwmcKJVzj-vOumNxVXPlgw_rKN2Rpxi';

export const supabase: SupabaseClient = createClient(url, anonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

export const SUPABASE_URL = url;
