import { useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Sidebar from '../components/Sidebar/Sidebar.jsx';
import Header from '../components/Header/Header.jsx';
import { useNewNotificationCount } from '../lib/useNewNotificationCount.js';

// Matches Tailwind's `lg` breakpoint, where the sidebar stops being a
// slide-in drawer and sits next to the page.
const DESKTOP_QUERY = '(min-width: 1024px)';

/**
 * Shared header + page frame for both Console layouts (AdminLayout,
 * SuperAdminLayout) -- previously duplicated whole. Only the label, the nav
 * items and the base path differ between the two; everything visual is
 * identical by design so the Admin Console and Super Admin Console read as
 * the same product. The sidebar is components/Sidebar/Sidebar.jsx (see
 * sidebarConfig.js for which items each role gets); the top bar is
 * components/Header/Header.jsx.
 */
export default function ConsoleLayout({ consoleLabel, basePath, navItems, outletContext }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  // Desktop: collapse to icons only. Mobile: open the drawer.
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const newNotifications = useNewNotificationCount(user, navItems, basePath);

  function toggleSidebar() {
    if (window.matchMedia(DESKTOP_QUERY).matches) {
      setIsCollapsed((v) => !v);
    } else {
      setIsMobileOpen((v) => !v);
    }
  }

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar
        consoleLabel={consoleLabel}
        basePath={basePath}
        navItems={navItems}
        isCollapsed={isCollapsed}
        isOpen={isMobileOpen}
        onClose={() => setIsMobileOpen(false)}
        newNotifications={newNotifications}
      />

      <div className="relative flex min-w-0 flex-1 flex-col">
        <Header
          consoleLabel={consoleLabel}
          user={user}
          onLogout={handleLogout}
          onToggleSidebar={toggleSidebar}
          isSidebarOpen={isMobileOpen}
          navItems={navItems}
          basePath={basePath}
          newCount={newNotifications}
        />
        <main className="relative z-10 mx-auto w-full max-w-screen-2xl flex-1 p-4 md:p-6">
          <Outlet context={outletContext} />
        </main>
      </div>
    </div>
  );
}
