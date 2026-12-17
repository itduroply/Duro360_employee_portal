import { useEffect, useRef } from 'react';
import { supabase } from './supabaseClient';

// Live refresh for lists.
//
// A database trigger (public.live_ping, see 20261217120000_live_refresh_ping.sql)
// sends a "changed" message on the channel `live:<topic>` when a module's data
// changes. The message carries no data. The page hears it and loads its list
// again through its own API, so each person still sees only what their access allows.
//
// Topics: credit, cvr, itr, complaints, expense, queries, vc.

// supabase.channel(name) gives back the same channel for the same name, and
// listeners cannot be added once it is subscribed. So each topic gets one
// channel, shared by every component that listens to it.
const channels = new Map(); // topic -> { channel, listeners: Set<fn> }

function listen(topic, fn) {
  let entry = channels.get(topic);
  if (!entry) {
    const listeners = new Set();
    const channel = supabase
      .channel(`live:${topic}`)
      .on('broadcast', { event: 'changed' }, () => listeners.forEach((l) => l()))
      .subscribe();
    entry = { channel, listeners };
    channels.set(topic, entry);
  }
  entry.listeners.add(fn);
  return () => {
    entry.listeners.delete(fn);
    if (entry.listeners.size === 0) {
      channels.delete(topic);
      supabase.removeChannel(entry.channel);
    }
  };
}

const isVisible = () => document.visibilityState === 'visible';

// Calls `onChange` when:
// - the database says the topic changed,
// - every `intervalMs` while the tab is visible (in case a message was missed),
// - the person comes back to the tab.
// Calls close together are joined into one, so one save loads the list once.
export function useLiveRefresh(topics, onChange, { intervalMs = 60000, enabled = true } = {}) {
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const list = (Array.isArray(topics) ? topics : [topics]).filter(Boolean);
  const topicKey = list.join('|');

  useEffect(() => {
    if (!enabled) return undefined;

    let wait;
    let lastRun = Date.now();
    const trigger = () => {
      clearTimeout(wait);
      wait = setTimeout(() => {
        lastRun = Date.now();
        onChangeRef.current?.();
      }, 400);
    };

    const stops = topicKey ? topicKey.split('|').map((topic) => listen(topic, trigger)) : [];

    // A hidden tab does not poll. It loads once when the person returns,
    // unless it loaded in the last few seconds.
    const timer = intervalMs ? setInterval(() => { if (isVisible()) trigger(); }, intervalMs) : null;
    const onReturn = () => { if (isVisible() && Date.now() - lastRun > 5000) trigger(); };
    document.addEventListener('visibilitychange', onReturn);
    window.addEventListener('focus', onReturn);

    return () => {
      clearTimeout(wait);
      if (timer) clearInterval(timer);
      stops.forEach((stop) => stop());
      document.removeEventListener('visibilitychange', onReturn);
      window.removeEventListener('focus', onReturn);
    };
  }, [topicKey, intervalMs, enabled]);
}
