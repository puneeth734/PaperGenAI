/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export const isSupabaseAuthConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabaseClient: SupabaseClient | null = isSupabaseAuthConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    })
  : null;

let runtimeClient: SupabaseClient | null = supabaseClient;
let runtimePromise: Promise<SupabaseClient> | null = null;

export function getSupabaseAuthClient(): SupabaseClient {
  if (!runtimeClient) {
    throw new Error(
      'Supabase Authentication is not configured. Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your environment.'
    );
  }
  return runtimeClient;
}

export async function resolveSupabaseAuthClient(): Promise<SupabaseClient> {
  if (runtimeClient) return runtimeClient;
  if (runtimePromise) return runtimePromise;

  runtimePromise = (async () => {
    try {
      const res = await fetch('/api/auth/public-config', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        const url = String(data?.supabaseUrl || '').trim();
        const key = String(data?.supabaseAnonKey || '').trim();
        if (url && key) {
          runtimeClient = createClient(url, key, {
            auth: {
              persistSession: false,
              autoRefreshToken: false,
              detectSessionInUrl: false,
            },
          });
          return runtimeClient;
        }
      }
    } catch {
      // Fall through to descriptive error below
    }
    throw new Error(
      'Supabase Authentication is not configured. Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your environment.'
    );
  })();

  try {
    return await runtimePromise;
  } catch (err) {
    runtimePromise = null;
    throw err;
  }
}
