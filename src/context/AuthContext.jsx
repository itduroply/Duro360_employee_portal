import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';

const AuthContext = createContext(null);

// Builds the shape the rest of the app expects (ProtectedRoute checks
// user.roles, Login.jsx checks user.roles.includes('ADMIN')) out of a
// Supabase auth user plus its matching public.profiles row.
async function loadUser(authUser) {
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('name, role, status, dealer_code, vendor_id, permissions, email, mobile_number, employee_id')
    .eq('id', authUser.id)
    .single();

  // PGRST116 = no row. Any other error is the network or the server, not the
  // account: mark it so tryResume() retries instead of showing the login page.
  if (error && error.code !== 'PGRST116') {
    const err = new Error(`Could not load your profile (${error.message}). Please try again.`);
    err.retryable = true;
    throw err;
  }
  if (!profile) {
    throw new Error('No profile found for this account. Contact the administrator.');
  }
  if (profile.status !== 'ACTIVE') {
    await supabase.auth.signOut();
    throw new Error('Login denied. Please contact Duroply.');
  }

  return {
    id: authUser.id,
    email: authUser.email,
    name: profile.name,
    roles: [profile.role],
    // Link to this Dealer's row in dealer_directory (null for non-Dealers).
    dealerCode: profile.dealer_code,
    vendorId: profile.vendor_id,
    // Only meaningful for ADMIN (which Admin Console features a SUPERADMIN
    // has granted it -- see components/Sidebar/sidebarConfig.js and layouts/AdminLayout.jsx).
    permissions: profile.permissions || [],
    // Shown in the profile card of the user menu.
    profileEmail: profile.email,
    mobile: profile.mobile_number,
    employeeId: profile.employee_id,
  };
}

// Calls the employee-login-otp Edge Function. The function is public, so there is no session to refresh.
async function invokeLoginOtp(body) {
  const { data, error } = await supabase.functions.invoke('employee-login-otp', { body });
  if (error) {
    let message = error.message;
    try {
      const reply = await error.context.json();
      if (reply?.error) message = reply.error;
    } catch {
      // Not JSON; keep the generic message.
    }
    throw new Error(message);
  }
  if (data?.error) throw new Error(data.error);
  return data;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true); // true while we check for an existing session

  // On first load, resume whatever session Supabase already has in local
  // storage (it manages its own persistence/refresh -- unlike the old
  // backend flow, there is no separate httpOnly-cookie dance to redo here).
  useEffect(() => {
    async function tryResume() {
      const { data } = await supabase.auth.getSession();
      const authUser = data.session?.user;
      if (!authUser) {
        setIsLoading(false);
        return;
      }
      // A user stays logged in until they press Logout. A network drop while
      // loading the profile must not send them to the login page, so retry
      // (1s, 2s, 4s, 8s). The session itself is never removed here.
      for (let attempt = 0; ; attempt++) {
        try {
          setUser(await loadUser(authUser));
          break;
        } catch (err) {
          if (!err.retryable || attempt >= 4) {
            setUser(null);
            break;
          }
          await new Promise((resolve) => setTimeout(resolve, 1000 * 2 ** attempt));
        }
      }
      setIsLoading(false);
    }
    tryResume();

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) {
        setUser(null);
      }
    });
    return () => subscription.subscription.unsubscribe();
  }, []);

  // Employee login page (/login): the work email, then a 6-digit code mailed to it.
  // The code is checked by the employee-login-otp Edge Function, which hands back a one-time
  // token; Supabase Auth turns that token into the session. Dealer accounts are refused here;
  // Dealers use the dealer-frontend app.
  const requestLoginOtp = useCallback(async (email) => {
    await invokeLoginOtp({ action: 'send', email: String(email).trim() });
  }, []);

  const verifyLoginOtp = useCallback(async (email, otp) => {
    const { tokenHash } = await invokeLoginOtp({ action: 'verify', email: String(email).trim(), otp: String(otp).trim() });
    const { data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'magiclink' });
    if (error || !data?.user) {
      if (error && (error.name === 'AuthRetryableFetchError' || error.status === 0)) {
        throw new Error(`Cannot reach the server (${error.message}). Check your internet, VPN or firewall.`);
      }
      throw new Error('We could not sign you in. Please ask for a new code.');
    }
    const loggedInUser = await loadUser(data.user);
    if (loggedInUser.roles.includes('DEALER')) {
      await supabase.auth.signOut();
      throw new Error('This login is for Duroply employees only.');
    }
    setUser(loggedInUser);
    return loggedInUser;
  }, []);

  // const logout = useCallback(async () => {
  //   await supabase.auth.signOut();
  //   setUser(null);
  // }, []);

  const logout = useCallback(async () => {
  // L-2: end DUROShop sessions first, while the 360 token is still valid.
  // Never blocks logout: if DUROShop is slow or down, we wait at most 3 seconds.
  try {
    await Promise.race([
      supabase.functions.invoke('duroshop-sso-logout', { body: {} }),
      new Promise((resolve) => setTimeout(resolve, 3000)),
    ]);
  } catch (err) {
    console.warn('DuroShop sign-out failed', err);
  }
  await supabase.auth.signOut();
  setUser(null);
}, []);

  return (
    <AuthContext.Provider value={{ user, isLoading, requestLoginOtp, verifyLoginOtp, logout }}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
