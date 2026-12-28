import { Link } from 'react-router-dom';
import { MenuIcon, CloseIcon } from '../common/icons.jsx';
import { NAV_ICONS } from '../Sidebar/navIcons.jsx';
import UserDropdown from './UserDropdown.jsx';
import HeaderSearch from './HeaderSearch.jsx';
import { theme } from '../../theme/themes.js';

// The bell shown while there are new notifications: it swings, and the
// clapper inside swings the other way, like a real bell ringing.
function AliveBell() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6 overflow-visible" fill="none" aria-hidden="true">
      <g className="animate-notif-swing" style={{ transformOrigin: '12px 3px', transformBox: 'view-box' }}>
        <path d="M12 3.2v1.3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M6 10.5a6 6 0 0 1 12 0v3.5l1.8 3H4.2L6 14v-3.5Z" fill="currentColor" fillOpacity="0.15" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        <g className="animate-notif-clapper" style={{ transformOrigin: '12px 17px', transformBox: 'view-box' }}>
          <circle cx="12" cy="19.6" r="1.7" fill="currentColor" />
        </g>
      </g>
    </svg>
  );
}

/**
 * Top bar: sidebar toggle and console name on the left; page search, a
 * Notifications shortcut and the user menu on the right. Colours come from
 * theme.ui (src/theme/themes.js). Used by layouts/ConsoleLayout.jsx.
 */
export default function Header({ consoleLabel, user, onLogout, onToggleSidebar, isSidebarOpen, navItems = [], basePath, newCount = 0 }) {
  const notifications = navItems.find((item) => item.key === 'notifications');
  const BellIcon = NAV_ICONS.notifications;
  const notificationsPath = notifications ? `${basePath}/${notifications.path}` : '';
  const bellLabel = newCount > 0 ? `Notifications: ${newCount} new` : 'Notifications';
  // An Admin (employee) sees a greeting by first name. A Super Admin keeps the console name.
  const isAdmin = Boolean(user?.roles?.includes('ADMIN'));
  const firstName = (user?.name || '').trim().split(/\s+/)[0];
  const headerTitle = isAdmin && firstName ? `Hello, ${firstName}` : consoleLabel;

  return (
    <header className={`sticky top-0 z-30 flex w-full border-b ${theme.ui.headerBar}`}>
      <div className="relative flex grow items-center justify-between gap-4 px-3 py-3 sm:px-6 lg:py-4">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onToggleSidebar}
            className={`flex h-10 w-10 items-center justify-center rounded-lg transition-colors lg:h-11 lg:w-11 ${theme.ui.headerToggle}`}
            aria-label="Toggle sidebar"
          >
            {isSidebarOpen ? <CloseIcon /> : <MenuIcon />}
          </button>
          {theme.decor && <span className="hidden h-8 w-px bg-gray-200 sm:block" aria-hidden="true" />}
          <span className={`hidden sm:block ${theme.ui.headerLabel} ${headerTitle !== consoleLabel ? "normal-case tracking-normal" : ""}`}>{headerTitle}</span>
        </div>

        <div className="flex items-center gap-3 sm:gap-4">
          <HeaderSearch navItems={navItems} basePath={basePath} />
          {notifications && (
            <Link
              to={notificationsPath}
              className={`relative flex h-11 w-11 items-center justify-center rounded-full transition-colors ${newCount > 0 ? 'bg-brand-50 text-brand-600 hover:bg-brand-100' : 'text-gray-700 hover:bg-gray-100'}`}
              aria-label={bellLabel}
              title={bellLabel}
            >
              {newCount > 0 ? <AliveBell /> : <BellIcon />}
              {newCount > 0 && (
                <>
                  {/* Stays until the person opens the Notifications page. */}
                  <span className="animate-notif-ripple pointer-events-none absolute inset-0 rounded-full border-2 border-brand-400" aria-hidden="true" />
                  <span className="animate-notif-ripple pointer-events-none absolute inset-0 rounded-full border-2 border-brand-300 [animation-delay:1s]" aria-hidden="true" />
                  <span className="animate-notif-party pointer-events-none absolute -right-3 -top-3 select-none text-[18px] leading-none" aria-hidden="true">🥳</span>
                  <span className="animate-notif-twinkle pointer-events-none absolute -left-1.5 -top-1.5 select-none text-[11px] leading-none" aria-hidden="true">✨</span>
                  <span className="animate-notif-twinkle pointer-events-none absolute -bottom-1 -left-2 select-none text-[9px] leading-none [animation-delay:0.8s]" aria-hidden="true">✨</span>
                  <span className="animate-notif-badge pointer-events-none absolute -bottom-1 -right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-error-500 px-1 text-[10px] font-semibold leading-none text-white ring-2 ring-white" aria-hidden="true">
                    {newCount > 99 ? '99+' : newCount}
                  </span>
                </>
              )}
            </Link>
          )}
          <span className="hidden h-8 w-px bg-gray-200 sm:block" aria-hidden="true" />
          <UserDropdown user={user} onLogout={onLogout} />
        </div>
      </div>
    </header>
  );
}
