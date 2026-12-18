import { createClient } from '@supabase/supabase-js';

const url = String(import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
const anonKey = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '');

export const authConfigured = Boolean(url && anonKey);

export const supabase = authConfigured
  ? createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'implicit',
      },
    })
  : null;

export async function getSession() {
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getSession();
  if (error) return null;
  return data.session ?? null;
}

export async function authHeaders() {
  const session = await getSession();
  if (!session?.access_token) return {};
  return { Authorization: `Bearer ${session.access_token}` };
}

export async function signOut() {
  if (supabase) await supabase.auth.signOut();
}

/**
 * Confirms the Supabase session is on the same allowlist the Worker enforces.
 * A random Supabase signup can obtain a token, but GET /api/proofs returns 403.
 */
export async function assertAllowed() {
  const headers = await authHeaders();
  if (!headers.Authorization) {
    return { ok: false, status: 401, message: 'Those credentials are not authorized.' };
  }
  let response;
  try {
    response = await fetch('/api/proofs', { headers, cache: 'no-store' });
  } catch {
    return { ok: false, status: 0, message: 'The proof service is not reachable from this session.' };
  }
  if (response.status === 401 || response.status === 403) {
    return { ok: false, status: response.status, message: 'Those credentials are not authorized.' };
  }
  if (response.status === 503) {
    return { ok: false, status: 503, message: 'Studio sign-in is not configured on this server.' };
  }
  if (!response.ok) {
    return { ok: false, status: response.status, message: 'Saved proofs could not be loaded.' };
  }
  const body = await response.json().catch(() => ({ proofs: [] }));
  return { ok: true, status: 200, proofs: Array.isArray(body.proofs) ? body.proofs : [], email: body.email || '' };
}

export async function signIn(email, password) {
  if (!supabase) {
    return { ok: false, message: 'Studio sign-in is not configured on this server.' };
  }
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { ok: false, message: 'Those credentials are not authorized.' };
  const allowed = await assertAllowed();
  if (!allowed.ok) {
    if (allowed.status === 401 || allowed.status === 403 || allowed.status === 503) await signOut();
    return { ok: false, message: allowed.message };
  }
  return { ok: true, email: allowed.email };
}

export async function sendPasswordReset(email) {
  if (!supabase) return { ok: false, message: 'Password reset is not configured on this server.' };
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${location.origin}/login`,
  });
  if (error) return { ok: false, message: 'Password reset could not be sent.' };
  return {
    ok: true,
    message: 'If that email belongs to an approved administrator, a password reset link will be sent.',
  };
}

export async function updatePassword(password) {
  if (!supabase) return { ok: false, message: 'Password reset is not configured on this server.' };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { ok: false, message: 'Password could not be updated.' };
  const allowed = await assertAllowed();
  if (!allowed.ok) {
    await signOut();
    return { ok: false, message: allowed.message };
  }
  return { ok: true };
}

export function safeNext(raw) {
  if (typeof raw !== 'string' || !raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) {
    return '/dashboard';
  }
  const path = raw.split('?')[0].replace(/\/+$/, '') || '/';
  if (path === '/studio' || path === '/dashboard') return raw;
  return '/dashboard';
}

export function loginUrl(nextPath) {
  return `/login?next=${encodeURIComponent(nextPath)}`;
}
