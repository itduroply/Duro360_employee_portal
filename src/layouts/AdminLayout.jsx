import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import axiosClient from '../api/axiosClient';
import ConsoleLayout from './ConsoleLayout.jsx';
import { complaintRights, getSidebarForRole, visitingCardRights, withComplaintPages, withExpensePages, withVisitingCardPages } from '../components/Sidebar/sidebarConfig.js';
import useComplaintAccess from '../pages/Complaints/useComplaintAccess.js';
import useVisitingCardAccess from '../pages/VisitingCard/useVisitingCardAccess.js';
import useExpenseAccess from '../pages/Expense/useExpenseAccess.js';

// Turn on when Expense goes live for everyone: Expense team members and Reporting
// Managers then see Expense without being given the permission.
const EXPENSE_FOR_APPROVERS = false;

/**
 * Admin Console -- role-gated on the frontend (UX only) AND, for every API
 * call it makes, independently enforced by the backend. A Dealer/Vendor
 * navigating here directly is bounced straight back to /dashboard, never
 * shown so much as a flash of this layout (see routes/ProtectedRoute.jsx).
 *
 * Which sidebar items actually show up is decided by getSidebarForRole
 * (components/Sidebar/sidebarConfig.js), cut down to whatever the signed-in
 * Admin's `permissions` a Super Admin granted it (see
 * pages/SuperAdmin/UsersManagement) -- unlike SuperAdminLayout, which always
 * gets the full sidebar.
 */
export default function AdminLayout() {
  const { user } = useAuth();
  const [simulatorEnabled, setSimulatorEnabled] = useState(true);
  // A manager or accounts member with complaints to approve sees Complaints
  // even without the permission; the submenu then only holds My Approvals.
  const { access: complaintAccess, refresh: refreshComplaintAccess } = useComplaintAccess();
  const { access: vcAccess, refresh: refreshVcAccess } = useVisitingCardAccess();
  const { access: expenseAccess } = useExpenseAccess();
  const complaintApprover = Boolean(complaintAccess?.isAccounts || complaintAccess?.isCoordinator || complaintAccess?.pending > 0 || complaintAccess?.hasHistory);

  useEffect(() => {
    let cancelled = false;
    axiosClient
      .get('/admin/simulator/config', { useRealToken: true })
      .then(({ data }) => {
        if (!cancelled) setSimulatorEnabled(Boolean(data.enabled));
      })
      .catch(() => {
        // If the config check itself fails, default to hiding the menu
        // item rather than assuming it's available.
        if (!cancelled) setSimulatorEnabled(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const permissions = complaintApprover && !(user?.permissions ?? []).includes('complaints')
    ? [...(user?.permissions ?? []), 'complaints']
    : user?.permissions;
  const rights = complaintRights({
    access: complaintAccess,
    fallbackCanFile: (user?.permissions ?? []).includes('complaints'),
  });
  // Visiting Card shows for people given the feature, and also for a reporting manager
  // or Visiting Card admin, whose submenu then holds only their own pages.
  const vcRights = visitingCardRights({ isSuperAdmin: false, access: vcAccess, canFile: (user?.permissions ?? []).includes('visitingCard') });
  const vcPermissions = (vcRights.canApprove || vcRights.isAdmin) && !(permissions ?? []).includes('visitingCard')
    ? [...(permissions ?? []), 'visitingCard']
    : permissions;
  // Expense shows for people given it. With EXPENSE_FOR_APPROVERS on, it also shows for anyone
  // in an Expense team or with reports, so an HR, Accounts member or Reporting Manager reaches
  // the claims waiting for them. Off for now: only the Super Admin (and anyone given the
  // Expense permission in Users) sees it.
  const expenseApprover = EXPENSE_FOR_APPROVERS && Boolean(expenseAccess?.reviewer || expenseAccess?.hasReports);
  const expensePermissions = expenseApprover && !(vcPermissions ?? []).includes('expense')
    ? [...(vcPermissions ?? []), 'expense']
    : vcPermissions;
  const navItems = withExpensePages(
    withVisitingCardPages(withComplaintPages(getSidebarForRole('ADMIN', { permissions: expensePermissions, simulatorEnabled }), rights), vcRights),
    { isSuperAdmin: false, reviewer: Boolean(expenseAccess?.reviewer), policyAdmin: Boolean(expenseAccess?.policyAdmin) },
  );

  return (
    <ConsoleLayout
      consoleLabel="ADMIN CONSOLE"
      basePath="/admin"
      navItems={navItems}
      outletContext={{ expenseAccess, simulatorEnabled, complaintAccess, complaintRights: rights, refreshComplaintAccess, vcAccess, vcRights, refreshVcAccess }}
    />
  );
}
