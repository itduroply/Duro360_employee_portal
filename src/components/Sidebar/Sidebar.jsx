import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import duroplyLogo from '../../assets/duroply-logo.png';
import duroplyLogoBrown from '../../assets/duroply-logo-brown.png';
import { NAV_ICONS } from './navIcons.jsx';
import { theme } from '../../theme/themes.js';
import { SilkWaves } from '../Decor/Decor.jsx';
import { openDuroShop } from '../../lib/duroShopSso';

// Sidebar colours come from the sidebar-* tokens (see src/theme/themes.js):
// cream in the woodland theme, plain white in the TailAdmin theme. The
// woodland theme (`theme.decor`) also centres the logo with the product line
// under it, drops the "Menu" heading, and draws silk-like waves at the foot.

function ChevronIcon({ open }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" className={`h-4 w-4 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} aria-hidden="true">
      <path d="M5 7.5l5 5 5-5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// Small icons for submenu items, chosen from the item key (expenseNew, vcApprovals, …).
const SubSvg = ({ children }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
    {children}
  </svg>
);
const SUB_ICONS = [
  [/^cvrCustomer$/, <SubSvg key="customer"><circle cx="12" cy="8" r="3.5" /><path d="M5 20c.6-3.6 3.4-6 7-6s6.4 2.4 7 6" /></SubSvg>],
  [/^cvrVendor$/, <SubSvg key="vendor"><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7" /><circle cx="7" cy="17.5" r="1.8" /><circle cx="17" cy="17.5" r="1.8" /></SubSvg>],
  [/New$/, <SubSvg key="new"><circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" /></SubSvg>],
  [/Approvals$/, <SubSvg key="approvals"><circle cx="12" cy="12" r="9" /><path d="m8.5 12.5 2.5 2.5 4.5-5" /></SubSvg>],
  [/(Settings|Policy)$/, <SubSvg key="settings"><circle cx="12" cy="12" r="3" /><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" /></SubSvg>],
  [/Access$/, <SubSvg key="access"><rect x="5" y="10.5" width="14" height="10" rx="2" /><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" /></SubSvg>],
  [/Admin$/, <SubSvg key="admin"><path d="M12 3 5 6v5.5c0 4.3 3 7.7 7 9.5 4-1.8 7-5.2 7-9.5V6l-7-3Z" /></SubSvg>],
  [/Advances$/, <SubSvg key="advances"><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 10h18M16 14.5h2" /></SubSvg>],
  [/Travel$/, <SubSvg key="travel"><path d="M10.5 13.5 3 11l1.5-1.5 7 1 4-4.5c.8-.8 2.2-.8 3 0s.8 2.2 0 3l-4.5 4 1 7L13.5 21l-2.5-7.5Z" /></SubSvg>],
  [/Teams$/, <SubSvg key="teams"><circle cx="9" cy="8" r="3" /><path d="M3 19c.5-3 3-4.5 6-4.5s5.5 1.5 6 4.5M16 5.5a3 3 0 0 1 0 5.5M18 14.5c1.6.6 2.6 2 3 4.5" /></SubSvg>],
  [/Desk$/, <SubSvg key="desk"><path d="M3 13h5l1.5 3h5L16 13h5M5 5h14l2 8v6H3v-6l2-8Z" /></SubSvg>],
  [/AllClaims$/, <SubSvg key="all"><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 13 9 5 9-5" /></SubSvg>],
];
const SUB_DEFAULT = <SubSvg><path d="M8 6h12M8 12h12M8 18h12" /><circle cx="4" cy="6" r="0.8" fill="currentColor" /><circle cx="4" cy="12" r="0.8" fill="currentColor" /><circle cx="4" cy="18" r="0.8" fill="currentColor" /></SubSvg>;
function subIcon(key) {
  return (SUB_ICONS.find(([re]) => re.test(key)) || [null, SUB_DEFAULT])[1];
}

// A menu item with a submenu, such as Complaints. It opens by itself while
// one of its pages is shown. Collapsed to icons, it links to its first page.
function NavGroup({ item, Icon, basePath, showText, onNavigate }) {
  const { pathname } = useLocation();
  const groupPath = `${basePath}/${item.path}`;
  const isInside = pathname === groupPath || pathname.startsWith(`${groupPath}/`);
  const [open, setOpen] = useState(isInside);
  const waiting = item.children.reduce((n, child) => n + (child.count || 0), 0);

  useEffect(() => {
    if (isInside) setOpen(true);
  }, [isInside]);

  // Open on one of its pages: the same light red as a selected tab, as the
  // submenu hangs below it. Collapsed to icons: the usual active look.
  const filled = isInside && showText;
  const rowClass = `group relative flex w-full items-center px-3 transition-all ${
    theme.decor ? 'gap-[18px] px-5 py-3 text-[14.5px]' : 'gap-3 py-2.5 text-theme-sm font-medium'
  } ${showText ? 'rounded-full' : 'rounded-lg lg:justify-center'} ${
    filled
      ? 'bg-brand-100 font-semibold text-brand-600'
      : isInside
        ? `bg-sidebar-active text-sidebar-active-text ${theme.ui.sidebarNavActive}`
        : 'text-sidebar-text hover:bg-sidebar-hover hover:text-sidebar-hover-text'
  }`;
  const iconClass = filled ? 'text-brand-600' : isInside ? 'text-sidebar-active-text' : 'text-sidebar-icon group-hover:text-sidebar-hover-text';

  if (!showText) {
    return (
      <li>
        <NavLink to={`${basePath}/${item.children[0].path}`} onClick={onNavigate} title={item.label} className={rowClass}>
          {Icon && <span className={iconClass}><Icon /></span>}
          {waiting > 0 && <span className="absolute right-2 top-1.5 h-2 w-2 rounded-full bg-brand-500" aria-hidden="true" />}
        </NavLink>
      </li>
    );
  }

  return (
    <li>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className={rowClass}>
        {Icon && <span className={iconClass}><Icon /></span>}
        <span className={`flex-1 truncate text-left ${isInside ? 'font-semibold' : ''}`}>{item.label}</span>
        {!open && waiting > 0 && (
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold leading-4 bg-brand-500 text-white`}>{waiting}</span>
        )}
        <ChevronIcon open={open} />
      </button>
      <div className={`grid transition-[grid-template-rows] duration-300 ease-out ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
        {/* Submenu: hangs from a thin line under the parent icon. Each item has
            a small icon; the open page sits in a soft white pill. */}
        <ul className={`overflow-hidden ${theme.decor ? 'ml-[29px]' : 'ml-[21px]'}`}>
          <li className="relative mt-1.5 border-l-2 border-gray-200 py-0.5 pl-3">
            <ul className="space-y-0.5">
              {item.children.map((child) => (
                <li key={child.key}>
                  <NavLink
                    to={`${basePath}/${child.path}`}
                    onClick={onNavigate}
                    tabIndex={open ? undefined : -1}
                    className={({ isActive }) =>
                      `group/sub flex items-center gap-2.5 rounded-full px-3.5 py-2 text-[13.5px] transition-all ${
                        isActive
                          ? 'bg-white font-semibold text-gray-900 shadow-[0_1px_3px_rgba(16,24,40,0.12),0_1px_2px_rgba(16,24,40,0.06)] ring-1 ring-gray-200/70'
                          : 'text-sidebar-text hover:bg-sidebar-hover hover:text-sidebar-hover-text'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span className={isActive ? 'text-gray-900' : 'text-sidebar-icon group-hover/sub:text-sidebar-hover-text'}>{subIcon(child.key)}</span>
                        <span className="flex-1 truncate">{child.label}</span>
                        {child.count > 0 && (
                          <span className="rounded-full bg-brand-500 px-2 py-0.5 text-[11px] font-semibold leading-4 text-white">{child.count}</span>
                        )}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </li>
        </ul>
      </div>
    </li>
  );
}

// DuroShop: not a page of this app. A click opens DuroShop in a new tab, already signed in.
function DuroShopItem({ item, Icon, showText, onNavigate }) {
  const [busy, setBusy] = useState(false);
  const handleClick = async () => {
    if (busy) return;
    setBusy(true);
    onNavigate?.();
    try {
      await openDuroShop();
    } catch (err) {
      window.alert(err.message || 'Could not open DuroShop.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <li>
      <button
        type="button"
        onClick={handleClick}
        disabled={busy}
        title={showText ? undefined : item.label}
        className={`group relative flex w-full items-center rounded-lg px-3 text-left text-sidebar-text transition-colors hover:bg-sidebar-hover hover:text-sidebar-hover-text disabled:opacity-60 ${
          theme.decor ? 'gap-[18px] px-5 py-3 text-[14.5px]' : 'gap-3 py-2 text-theme-sm font-medium'
        } ${showText ? '' : 'lg:justify-center'}`}
      >
        {Icon && <span className="text-sidebar-icon group-hover:text-sidebar-hover-text"><Icon /></span>}
        {showText && <span className="flex-1 truncate">{busy ? 'Opening…' : item.label}</span>}
      </button>
    </li>
  );
}

export default function Sidebar({ consoleLabel, basePath, navItems: allNavItems, isCollapsed, isOpen, onClose, newNotifications = 0 }) {
  const showText = !isCollapsed || isOpen;
  // The woodland design lists only pages that are built (no "coming soon").
  const navItems = theme.decor ? allNavItems.filter((item) => item.implemented) : allNavItems;

  return (
    <>
      {/* Dark backdrop behind the sidebar on mobile. */}
      <div
        className={`fixed inset-0 z-40 bg-gray-900/50 lg:hidden ${isOpen ? 'block' : 'hidden'}`}
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        className={`fixed left-0 top-0 z-50 flex h-screen flex-col overflow-hidden bg-sidebar shadow-[1px_0_0_rgba(16,24,40,0.04)] bg-sidebar-texture bg-cover ${theme.decor ? 'px-3' : 'px-5'} transition-all duration-300 lg:sticky lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        } ${showText ? 'w-[255px]' : 'w-[255px] lg:w-[90px]'}`}
      >
        <div className={`flex shrink-0 items-center gap-3 ${theme.decor ? 'pb-7 pt-6' : 'pb-7 pt-8'} ${showText ? '' : 'lg:justify-center'}`}>
          {showText && theme.decor ? (
            <div className="flex w-full flex-col items-center text-center">
              <img
                src={theme.sidebarLogoBrown ? duroplyLogoBrown : duroplyLogo}
                alt="DUROPLY"
                className={`h-[37px] w-auto ${theme.sidebarLogoWhite ? 'brightness-0 invert' : ''}`}
              />
            </div>
          ) : showText ? (
            <>
              <img src={duroplyLogo} alt="DUROPLY" className="h-6 w-auto shrink-0" />
              <span className="h-6 w-px bg-sidebar-divider" aria-hidden="true" />
              <span className="text-[11px] font-semibold uppercase leading-tight tracking-[0.12em] text-sidebar-muted">
                {consoleLabel}
              </span>
            </>
          ) : (
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-500 text-base font-bold text-white">
              D
            </span>
          )}
        </div>

        <nav className={`no-scrollbar relative z-10 flex-1 overflow-y-auto ${theme.decor ? '-mr-3' : '-mr-5'}`}>
          {!theme.decor && (
            <h3
              className={`mb-4 flex text-xs uppercase leading-5 text-sidebar-muted ${showText ? 'justify-start' : 'lg:justify-center'}`}
            >
              {showText ? 'Menu' : '•••'}
            </h3>
          )}
          <ul className={`mb-6 flex flex-col py-1 ${theme.decor ? 'gap-1.5 pr-3' : 'gap-1 pr-5'}`}>
            {navItems.map((item) => {
              const Icon = NAV_ICONS[item.key];
              if (item.children?.length) {
                return (
                  <NavGroup key={item.key} item={item} Icon={Icon} basePath={basePath} showText={showText} onNavigate={onClose} />
                );
              }
              if (item.action === 'duroshop') {
                return <DuroShopItem key={item.key} item={item} Icon={Icon} showText={showText} onNavigate={onClose} />;
              }
              return (
                <li key={item.key}>
                  <NavLink
                    to={item.path ? `${basePath}/${item.path}` : basePath}
                    state={item.state}
                    end={item.end}
                    onClick={onClose}
                    title={showText ? undefined : item.label}
                    className={({ isActive }) =>
                      `group relative flex items-center rounded-lg px-3 transition-colors ${
                        theme.decor ? 'gap-[18px] px-5 py-3 text-[14.5px]' : 'gap-3 py-2 text-theme-sm font-medium'
                      } ${
                        showText ? '' : 'lg:justify-center'
                      } ${
                        isActive && item.implemented
                          ? `nav-tab-active ${theme.decor ? '-mr-3' : '-mr-5'} rounded-l-full rounded-r-none font-semibold text-brand-600`
                          : 'text-sidebar-text hover:bg-sidebar-hover hover:text-sidebar-hover-text'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {Icon && (
                          <span
                            className={`relative ${
                              isActive && item.implemented
                                ? 'text-brand-600'
                                : 'text-sidebar-icon group-hover:text-sidebar-hover-text'
                            }`}
                          >
                            <Icon />
                            {/* Collapsed sidebar: a small red dot on the bell. */}
                            {item.key === 'notifications' && newNotifications > 0 && !showText && (
                              <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-error-500 ring-2 ring-white" aria-hidden="true" />
                            )}
                          </span>
                        )}
                        {showText && <span className="flex-1 truncate">{item.label}</span>}
                        {/* New notifications: the party face dances next to the count. */}
                        {showText && item.key === 'notifications' && newNotifications > 0 && (
                          <span className="flex items-center gap-1" title={`${newNotifications} new`}>
                            <span className="animate-notif-party inline-block text-[15px] leading-none" aria-hidden="true">🥳</span>
                            <span className="animate-notif-badge flex h-5 min-w-[20px] items-center justify-center rounded-full bg-error-500 px-1.5 text-[11px] font-semibold leading-none text-white">
                              {newNotifications > 99 ? '99+' : newNotifications}
                            </span>
                          </span>
                        )}
                        {showText && item.badge && (
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-medium uppercase text-success-600 ${
                              isActive ? 'bg-success-100' : 'bg-success-50 group-hover:bg-success-100'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </nav>

        {theme.decor && <SilkWaves className="absolute bottom-0 left-0 h-[340px] w-full [mask-image:linear-gradient(to_bottom,transparent,black_35%)]" />}
      </aside>
    </>
  );
}
