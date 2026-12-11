const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

/**
 * Demo mode is the default when Supabase is not configured. It stores data in
 * localStorage so the entire product can be explored without any cloud setup.
 */
export const isDemoMode =
  import.meta.env.VITE_FORCE_DEMO === 'true' || !isSupabaseConfigured;

export const ADMIN_PASSCODE = import.meta.env.VITE_ADMIN_PASSCODE || 'civic-demo';
