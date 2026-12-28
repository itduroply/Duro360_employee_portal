import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { isForMe, notificationsApi } from '../api/notificationsApi.js';
import { SEEN_EVENT, deliveredAt, getSeenAt, markSeen } from './notificationSeen.js';

const CHECK_EVERY = 60000;

// How many notifications reached this person after they last opened the
// Notifications page. Ones the person sent themselves do not count. Opening
// the page sets the count back to 0.
// Used once in layouts/ConsoleLayout.jsx; the count goes to the header bell and the sidebar.
export function useNewNotificationCount(user, navItems, basePath) {
  const item = navItems.find((i) => i.key === 'notifications');
  const enabled = Boolean(item);
  const { pathname } = useLocation();
  const path = item ? `${basePath}/${item.path}`.replace(/\/+$/, '') : '';
  const onPage = Boolean(path) && pathname.replace(/\/+$/, '') === path;

  const [count, setCount] = useState(0);
  const userId = user?.id;
  const userName = user?.name;
  const isDealer = Boolean(user?.roles?.includes('DEALER'));
  const dealerCode = user?.dealerCode;

  useEffect(() => {
    if (!enabled || !userId) return undefined;
    if (onPage) markSeen(userId);
    let alive = true;
    let branch;

    async function check() {
      try {
        if (branch === undefined) branch = await notificationsApi.myBranch(isDealer).catch(() => null);
        const rows = await notificationsApi.recentDelivered();
        const seenAt = getSeenAt(userId);
        const me = { isDealer, dealerCode, branch };
        const fresh = rows.filter((n) => {
          const at = deliveredAt(n);
          return at && at > seenAt && isForMe(n, me) && !(userName && n.by === userName);
        }).length;
        if (alive) setCount(fresh);
      } catch {
        // The bell is a hint only; a failed check tries again next time.
      }
    }

    const clear = () => setCount(0);
    check();
    const timer = setInterval(() => (onPage ? markSeen(userId) : check()), CHECK_EVERY);
    window.addEventListener(SEEN_EVENT, clear);
    window.addEventListener('storage', check);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener(SEEN_EVENT, clear);
      window.removeEventListener('storage', check);
    };
  }, [enabled, userId, userName, isDealer, dealerCode, onPage]);

  return onPage ? 0 : count;
}
