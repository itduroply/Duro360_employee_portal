// When a person last opened their notifications, kept in this browser.
// The header bell shows "new" for anything delivered after this time.
const KEY = (userId) => `duro-notifications-seen:${userId}`;
export const SEEN_EVENT = 'duro-notifications-seen';

// First visit with no saved time: the last 7 days count as new.
const FIRST_VISIT_WINDOW = 7 * 24 * 3600 * 1000;

export function getSeenAt(userId) {
  const saved = userId ? window.localStorage.getItem(KEY(userId)) : null;
  const t = saved ? Date.parse(saved) : NaN;
  return Number.isNaN(t) ? Date.now() - FIRST_VISIT_WINDOW : t;
}

// The seen time as it was before the latest markSeen, so the page can still
// mark as new what the person had not seen when they opened it.
const before = {};
export function getSeenBefore(userId) {
  return before[userId] ?? getSeenAt(userId);
}

export function markSeen(userId) {
  if (!userId) return;
  before[userId] = getSeenAt(userId);
  window.localStorage.setItem(KEY(userId), new Date().toISOString());
  window.dispatchEvent(new Event(SEEN_EVENT));
}

// The time a notification reached people: its scheduled time, or when it was sent.
// Null while it is still a draft or waiting for its time.
export function deliveredAt(n) {
  if (n.status === 'Sent') return Date.parse(n.sentAt || n.createdAt) || null;
  if (n.status === 'Scheduled' && n.scheduledAt) {
    const t = Date.parse(n.scheduledAt);
    return t <= Date.now() ? t : null;
  }
  return null;
}
