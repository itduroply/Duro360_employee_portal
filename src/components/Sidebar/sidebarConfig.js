
export const SIDEBAR_FEATURES = [
  { key: 'dashboard', label: 'Dashboard', path: '', end: true, implemented: true, alwaysVisible: true },
  // Users is always shown to the Super Admin. An Employee sees it once the Super Admin gives it in Users.
  { key: 'users', label: 'Users', path: 'users', implemented: true },
  { key: 'dealers', label: 'Dealers', path: 'dealers', implemented: true },
  // { key: 'orders', label: 'Orders', path: 'orders', implemented: true },
  // { key: 'invoices', label: 'Invoices', path: 'invoices', implemented: true },
  // { key: 'payments', label: 'Payments', path: 'payments', implemented: true },
  // { key: 'outstanding', label: 'Outstanding', path: 'outstanding', implemented: true },
  // Schemes hidden for now (sidebar, Users permissions, route, Reports). Restore all four to bring it back.
  // { key: 'schemes', label: 'Schemes', path: 'schemes', implemented: true },
  { key: 'dealerUnlocking', label: 'Dealer Unlocking', path: 'dealer-unlocking', implemented: true },
  // Customer / Vendor requisition (cvr_applications). Each page is its own permission in Users
  // (assignChildren): cvrCustomer, cvrVendor. The old 'customerRequisition' key still opens both.
  // Approvers are set by the Super Admin inside each page (app_approval_routing).
  {
    key: 'customerRequisition', label: 'Customer/Vendor Requisition', path: 'customer-requisition', implemented: true, assignChildren: true,
    children: [
      { key: 'cvrCustomer', label: 'Customer Requisition', path: 'customer-requisition/customer', implemented: true },
      { key: 'cvrVendor', label: 'Vendor Requisition', path: 'customer-requisition/vendor', implemented: true },
    ],
  },
  // IT Peripherals requisition (it_requisitions). Assignable in Users. The reporting manager approves,
  // then an IT Head (set by the Super Admin inside the module) approves and issues.
  { key: 'itPeripherals', label: 'IT Peripherals', path: 'it-peripherals', implemented: true },
  { key: 'warranty', label: 'Duro Certificates', path: 'warranty', implemented: true },
  // { key: 'documents', label: 'Dealer Documents', path: 'documents', implemented: true },
  { key: 'queries', label: 'Dealer Queries', path: 'queries', implemented: true },
  { key: 'complaints', label: 'Complaints', path: 'complaints', implemented: true },
  // Expense is an assignable permission: only Super Admin sees it by default,
  // others see it once Super Admin assigns it in Users.
  {
    key: 'expense', label: 'Expense', path: 'expense', implemented: true,
    children: [
      { key: 'expenseNew', label: 'New Claim', path: 'expense/new', implemented: true },
      { key: 'expenseClaims', label: 'My Claims', path: 'expense/claims', implemented: true },
      { key: 'expenseAdvances', label: 'Advances', path: 'expense/advances', implemented: true },
      { key: 'expenseTravel', label: 'Travel Requests', path: 'expense/travel', implemented: true },
      { key: 'expenseApprovals', label: 'Approvals', path: 'expense/approvals', implemented: true },
    ],
  },
  // Visiting Card is an assignable feature: the Super Admin gives it to an employee in Users.
  // A reporting manager with a requisition to approve, and a Visiting Card admin, see it too.
  // Its submenu is built per person by withVisitingCardPages() below.
  { key: 'visitingCard', label: 'Visiting Card', path: 'visiting-card', implemented: true },
  { key: 'notifications', label: 'Notifications', path: 'notifications', implemented: true },
  // Opens the DuroShop app in a new tab, already signed in (see lib/duroShopSso.js). Not a page here.
  // Assignable in Users: only the Super Admin sees it until it is given to an employee.
  // duroshop-sso checks the same permission, then DuroShop's own auth_check_email rule.
  { key: 'duroshop', label: 'DuroShop', action: 'duroshop', implemented: true },
  { key: 'reports', label: 'Reports', path: 'reports', implemented: true },
  { key: 'auditLogs', label: 'Audit Logs', path: 'audit-logs', implemented: true },
  { key: 'simulator', label: 'Simulator', path: 'simulator', implemented: true, badge: 'Dev/Test' },
  { key: 'settings', label: 'Settings', path: 'coming-soon', state: { moduleName: 'Settings' } },
];


export const DEALER_FEATURES = [
  { key: 'dashboard', label: 'Dashboard', path: '', end: true, implemented: true },
  { key: 'profile', label: 'My Profile', path: 'profile', implemented: true },
  { key: 'invoices', label: 'Invoices', path: 'invoices', implemented: true },
  { key: 'payments', label: 'Payments', path: 'payments', implemented: true },
  { key: 'outstanding', label: 'Outstanding', path: 'outstanding', implemented: true },
  { key: 'transactions', label: 'Transactions', path: 'transactions', implemented: true },
  // { key: 'schemes', label: 'Schemes', path: 'schemes', implemented: true },
  { key: 'warranty', label: 'Duro Certificates', path: 'warranty', implemented: true },
  // { key: 'documents', label: 'Documents', path: 'documents', implemented: true },
  { key: 'queries', label: 'Queries', path: 'queries', implemented: true },
  { key: 'notifications', label: 'Notifications', path: 'notifications', implemented: true },
  { key: 'reports', label: 'Reports', path: 'reports', implemented: true },
];


// A feature with assignChildren is given page by page: each child is its own permission.
export const ASSIGNABLE_ADMIN_PERMISSIONS = SIDEBAR_FEATURES.filter((item) => !item.alwaysVisible).flatMap((item) =>
  item.assignChildren ? item.children.map(({ key, label }) => ({ key, label })) : [{ key: item.key, label: item.label }]
);

// Old permission keys that stand for all the pages of a feature.
const LEGACY_ALL_CHILDREN = { customerRequisition: true };

// The pages of an assignChildren feature this person may open.
function allowedChildren(item, permissions) {
  if (LEGACY_ALL_CHILDREN[item.key] && permissions.includes(item.key)) return item.children;
  return item.children.filter((child) => permissions.includes(child.key));
}

// Customer/Vendor Requisition: which pages a person may open (the Super Admin: both).
export function cvrPages(role, permissions = []) {
  const item = SIDEBAR_FEATURES.find((f) => f.key === 'customerRequisition');
  const pages = role === 'SUPERADMIN' ? item.children : allowedChildren(item, permissions);
  return { customer: pages.some((c) => c.key === 'cvrCustomer'), vendor: pages.some((c) => c.key === 'cvrVendor') };
}
 
export function getSidebarForRole(role, { permissions = [], simulatorEnabled = true } = {}) {
  if (role === 'DEALER') return DEALER_FEATURES;

  // Super Admin gets every item, "Users" straight after Dashboard.
  const items =
    role === 'SUPERADMIN'
      ? SIDEBAR_FEATURES
      : SIDEBAR_FEATURES.flatMap((item) => {
          if (item.assignChildren) {
            const children = allowedChildren(item, permissions);
            return children.length ? [{ ...item, children }] : [];
          }
          return item.alwaysVisible || permissions.includes(item.key) ? [item] : [];
        });

  return items.filter((item) => item.key !== 'simulator' || simulatorEnabled);
}

// The Complaints submenu. `need` says who sees each page: `file` for people
// who may file complaints, `approve` for approvers, `superadmin` for the
// Super Admin only. withComplaintPages() picks the pages for one person.
export const COMPLAINT_PAGES = [
  { key: 'complaintsNew', iconKey: 'complaints', label: 'Register Complaint', path: 'complaints/new', implemented: true, need: 'file' },
  { key: 'complaintsHistory', iconKey: 'complaints', label: 'Complaint History', path: 'complaints/history', implemented: true, need: 'file' },
  { key: 'complaintsApprovals', iconKey: 'complaints', label: 'My Approvals', path: 'complaints/approvals', implemented: true, need: 'approve' },
  { key: 'complaintsSettings', iconKey: 'complaints', label: 'Approval Settings', path: 'complaints/settings', implemented: true, need: 'superadmin' },
  { key: 'complaintsAccess', iconKey: 'complaints', label: 'Assign Users', path: 'complaints/access', implemented: true, need: 'superadmin' },
];

// What one person may do in Complaints, from my_complaint_access(). While
// that is still loading, `fallbackCanFile` (the complaints permission) is used.
export function complaintRights({ isSuperAdmin = false, access = null, fallbackCanFile = false } = {}) {
  // The Coordinator, the factory team and the accounts team only approve. They do not
  // file complaints, so they get My Approvals and nothing else (a Super Admin keeps everything).
  const approvalOnly = Boolean(access && (access.isAccounts || access.isCoordinator || access.isFactory));
  const canFile = isSuperAdmin || (access ? Boolean(access.canFile) && !approvalOnly : fallbackCanFile);
  const canApprove = isSuperAdmin || Boolean(access && (approvalOnly || access.pending > 0 || access.hasHistory));
  // The Coordinator and the reporting manager (level 1) open the edit page without the filing
  // pages. The database decides, complaint by complaint, who may really edit.
  const canEdit = canFile || Boolean(access?.isCoordinator) || Boolean(access && access.pending > 0);
  return { canFile, canEdit, canApprove, isSuperAdmin, pending: access?.pending ?? 0 };
}

// Gives the Complaints item its submenu. My Approvals carries the count of
// complaints waiting on this person.
export function withComplaintPages(navItems, rights) {
  const children = COMPLAINT_PAGES.filter((page) =>
    page.need === 'file' ? rights.canFile : page.need === 'approve' ? rights.canApprove : rights.isSuperAdmin
  ).map((page) => (page.key === 'complaintsApprovals' && rights.pending > 0 ? { ...page, count: rights.pending } : page));
  return navItems.map((item) => (item.key === 'complaints' ? { ...item, children } : item));
}

// The Visiting Card submenu. `need` says who sees each page: `all` for every
// person given the Visiting Card feature, `approve` for reporting managers, `admin` for Visiting Card admins
// (chosen in Users > Employees).
export const VISITING_CARD_PAGES = [
  { key: 'vcNew', label: 'New Requisition', path: 'visiting-card/new', implemented: true, need: 'all' },
  { key: 'vcMine', label: 'Requisition History', path: 'visiting-card/requisitions', implemented: true, need: 'all' },
  { key: 'vcApprovals', label: 'My Approvals', path: 'visiting-card/approvals', implemented: true, need: 'approve' },
  { key: 'vcAdmin', label: 'Admin Desk', path: 'visiting-card/admin', implemented: true, need: 'admin' },
];

// What one person may do in Visiting Card, from vc_access().
export function visitingCardRights({ isSuperAdmin = false, access = null, canFile = false } = {}) {
  return {
    isSuperAdmin,
    canFile: isSuperAdmin || canFile,
    isAdmin: isSuperAdmin || Boolean(access?.isAdmin),
    canApprove: isSuperAdmin || Boolean(access && (access.managerPending > 0 || access.hasManagerHistory)),
    managerPending: access?.managerPending ?? 0,
    adminPending: access?.adminPending ?? 0,
  };
}

// The Expense submenu. `need` says who sees each page: `all` for every person
// with Expense, `review` for HR, HR Head and Accounts (and the Super Admin),
// `admin` for the Super Admin only. withExpensePages() picks the pages for one person.
export const EXPENSE_PAGES = [
  { key: 'expenseNew', label: 'New Claim', path: 'expense/new', implemented: true, need: 'all' },
  { key: 'expenseClaims', label: 'My Claims', path: 'expense/claims', implemented: true, need: 'all' },
  { key: 'expenseAdvances', label: 'Advances', path: 'expense/advances', implemented: true, need: 'all' },
  { key: 'expenseTravel', label: 'Travel Requests', path: 'expense/travel', implemented: true, need: 'all' },
  { key: 'expenseApprovals', label: 'Approvals', path: 'expense/approvals', implemented: true, need: 'all' },
  { key: 'expenseDesk', label: 'Review Desk', path: 'expense/desk', implemented: true, need: 'review' },
  { key: 'expenseAllClaims', label: 'All Claims', path: 'expense/all-claims', implemented: true, need: 'admin' },
  { key: 'expenseTeams', label: 'Approval Teams', path: 'expense/teams', implemented: true, need: 'admin' },
  { key: 'expensePolicy', label: 'Policy and Setup', path: 'expense/policy', implemented: true, need: 'policy' },
];

// rights: { isSuperAdmin, reviewer, policyAdmin } from useExpenseAccess().
// 'policy' pages are for the HR team, the HR Head and the Super Admin.
export function withExpensePages(navItems, { isSuperAdmin = false, reviewer = false, policyAdmin = false } = {}) {
  const children = EXPENSE_PAGES.filter((page) =>
    page.need === 'all' ? true
      : page.need === 'review' ? isSuperAdmin || reviewer
        : page.need === 'policy' ? isSuperAdmin || policyAdmin
          : isSuperAdmin
  );
  return navItems.map((item) => (item.key === 'expense' ? { ...item, children } : item));
}

// Gives the Visiting Card item its submenu, with the waiting counts on the approval pages.
export function withVisitingCardPages(navItems, rights) {
  const children = VISITING_CARD_PAGES.filter((page) =>
    page.need === 'all' ? rights.canFile : page.need === 'approve' ? rights.canApprove : rights.isAdmin
  ).map((page) => {
    const count = page.key === 'vcApprovals' ? rights.managerPending : page.key === 'vcAdmin' ? rights.adminPending : 0;
    return count > 0 ? { ...page, count } : page;
  });
  return navItems.map((item) => (item.key === 'visitingCard' ? { ...item, children } : item));
}
