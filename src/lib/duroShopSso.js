import { supabase } from './supabaseClient';

// Opens DuroShop in a new tab, already signed in as the current Duro360 user.
// Call it straight from a click handler: the tab is opened before the await, or the
// browser's pop-up blocker would stop it.
export async function openDuroShop() {
  const tab = window.open('', '_blank');
  try {
    const { data, error } = await supabase.functions.invoke('duroshop-sso', { method: 'POST' });
    if (error || !data?.url) {
      let message = data?.error || error?.message || 'Could not open DuroShop.';
      try {
        const reply = await error?.context?.json();
        if (reply?.error) message = reply.error;
      } catch {
        // Not JSON; keep the message.
      }
      throw new Error(message);
    }
    if (tab) tab.location.href = data.url;
    else window.location.href = data.url;
  } catch (err) {
    // Do not show DuroShop's login page: close the empty tab and let the caller show why.
    if (tab) tab.close();
    throw err;
  }
}
