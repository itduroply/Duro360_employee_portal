import { supabase } from './supabaseClient';

// A user stays logged in until they press Logout themselves.
//
// When an Edge Function answers 401, the access token has usually run out
// while the tab sat in the background (browsers slow down timers there, so the
// automatic refresh can be late). Refresh once and tell the caller whether to
// send the call again.
//
// This must never call signOut(). A short network drop or a slow server would
// otherwise throw the user back to the login page. If the refresh token is
// truly dead (revoked, or the account was removed), Supabase removes the
// session by itself and fires SIGNED_OUT, and AuthContext returns to login.
export async function refreshAfter401() {
  const { data, error } = await supabase.auth.refreshSession();
  return !error && !!data?.session;
}

export const SESSION_RETRY_MESSAGE = 'Could not confirm your login just now. Please try again.';
