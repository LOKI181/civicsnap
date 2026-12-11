type SupabaseEnv = {
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_ANON_KEY?: string;
  /** New Supabase dashboards call the browser-safe key "publishable". */
  VITE_SUPABASE_PUBLISHABLE_KEY?: string;
};

export interface SupabaseConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  isSupabaseConfigured: boolean;
}

/**
 * Accept both browser-safe key names: the legacy `anon` JWT and the newer
 * `sb_publishable_...` key. The anon name wins when both are present.
 */
export function resolveSupabaseConfig(env: SupabaseEnv): SupabaseConfig {
  const supabaseUrl = env.VITE_SUPABASE_URL?.trim() ?? '';
  const supabaseAnonKey =
    env.VITE_SUPABASE_ANON_KEY?.trim() ||
    env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    '';

  return {
    supabaseUrl,
    supabaseAnonKey,
    isSupabaseConfigured: Boolean(supabaseUrl && supabaseAnonKey),
  };
}

const config = resolveSupabaseConfig(import.meta.env);

export const { supabaseUrl, supabaseAnonKey, isSupabaseConfigured } = config;

/**
 * Demo mode is the default when Supabase is not configured. It stores data in
 * localStorage so the entire product can be explored without any cloud setup.
 */
export const isDemoMode =
  import.meta.env.VITE_FORCE_DEMO === 'true' || !isSupabaseConfigured;

export const ADMIN_PASSCODE = import.meta.env.VITE_ADMIN_PASSCODE || 'civic-demo';
