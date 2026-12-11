import { describe, expect, it } from 'vitest';
import { resolveSupabaseConfig } from './env';

const URL = 'https://example.supabase.co';

describe('resolveSupabaseConfig', () => {
  it('reads the legacy anon key', () => {
    expect(
      resolveSupabaseConfig({
        VITE_SUPABASE_URL: URL,
        VITE_SUPABASE_ANON_KEY: 'anon-key',
      }),
    ).toEqual({
      supabaseUrl: URL,
      supabaseAnonKey: 'anon-key',
      isSupabaseConfigured: true,
    });
  });

  it('falls back to the new publishable key name', () => {
    expect(
      resolveSupabaseConfig({
        VITE_SUPABASE_URL: URL,
        VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_key',
      }),
    ).toEqual({
      supabaseUrl: URL,
      supabaseAnonKey: 'sb_publishable_key',
      isSupabaseConfigured: true,
    });
  });

  it('prefers the anon key when both names are set', () => {
    const config = resolveSupabaseConfig({
      VITE_SUPABASE_URL: URL,
      VITE_SUPABASE_ANON_KEY: 'anon-key',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'publishable-key',
    });

    expect(config.supabaseAnonKey).toBe('anon-key');
  });

  it('trims values and treats blanks as unconfigured', () => {
    expect(
      resolveSupabaseConfig({
        VITE_SUPABASE_URL: `  ${URL}  `,
        VITE_SUPABASE_ANON_KEY: '   ',
        VITE_SUPABASE_PUBLISHABLE_KEY: ' sb_publishable_key ',
      }),
    ).toEqual({
      supabaseUrl: URL,
      supabaseAnonKey: 'sb_publishable_key',
      isSupabaseConfigured: true,
    });

    expect(
      resolveSupabaseConfig({
        VITE_SUPABASE_URL: ' ',
        VITE_SUPABASE_ANON_KEY: 'key',
      }).isSupabaseConfigured,
    ).toBe(false);
  });
});
