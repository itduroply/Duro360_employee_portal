import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute.jsx';
import PageLoader from '../components/common/PageLoader.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { roleHome } from './roleHome.js';
import { cvrPages } from '../components/Sidebar/sidebarConfig.js';

const EmployeeLogin = lazy(() => import('../pages/Login/EmployeeLogin.jsx'));
const EmailLinkLanding = lazy(() => import('../pages/EmailLinks/EmailLinkLanding.jsx'));
const Dashboard = lazy(() => import('../pages/Dashboard/Dashboard.jsx'));

const AdminLayout = lazy(() => import('../layouts/AdminLayout.jsx'));
const AdminOverview = lazy(() => import('../pages/Admin/AdminOverview.jsx'));
const SimulatorDashboard = lazy(() => import('../pages/Admin/Simulator/SimulatorDashboard.jsx'));
const ComingSoon = lazy(() => import('../pages/Admin/ComingSoon.jsx'));

const SuperAdminLayout = lazy(() => import('../layouts/SuperAdminLayout.jsx'));
const SuperAdminOverview = lazy(() => import('../pages/SuperAdmin/SuperAdminOverview.jsx'));
const UsersPage = lazy(() => import('../pages/SuperAdmin/UsersManagement/UsersPage.jsx'));

const DealersDirectory = lazy(() => import('../pages/Dealers/DealersDirectory.jsx'));
const OrdersPage = lazy(() => import('../pages/Orders/OrdersPage.jsx'));
const InvoicesPage = lazy(() => import('../pages/Invoices/InvoicesPage.jsx'));
const PaymentsPage = lazy(() => import('../pages/Payments/PaymentsPage.jsx'));
const OutstandingPage = lazy(() => import('../pages/Outstanding/OutstandingPage.jsx'));
// const SchemesPage = lazy(() => import('../pages/Schemes/SchemesPage.jsx'));
const CreditApprovalPage = lazy(() => import('../modules/creditApproval/CreditApprovalPage.jsx'));
const CustomerRequisitionPage = lazy(() => import('../modules/customerRequisition/CustomerRequisitionPage.jsx'));
const ItPeripheralsPage = lazy(() => import('../modules/itPeripherals/ItPeripheralsPage.jsx'));
const WarrantyPage = lazy(() => import('../pages/Warranty/WarrantyPage.jsx'));
const CertificatePrintPage = lazy(() => import('../pages/Warranty/CertificatePrintPage.jsx'));
// const DocumentsPage = lazy(() => import('../pages/Documents/DocumentsPage.jsx'));
const QueriesPage = lazy(() => import('../pages/Queries/QueriesPage.jsx'));
const ComplaintsPage = lazy(() => import('../pages/Complaints/ComplaintsPage.jsx'));
const FileComplaintPage = lazy(() => import('../pages/Complaints/FileComplaintPage.jsx'));
const ComplaintHistoryPage = lazy(() => import('../pages/Complaints/ComplaintHistoryPage.jsx'));
const ComplaintApprovalsPage = lazy(() => import('../pages/Complaints/ComplaintApprovalsPage.jsx'));
const ComplaintSettingsPage = lazy(() => import('../pages/Complaints/ComplaintSettingsPage.jsx'));
const ComplaintAccessPage = lazy(() => import('../pages/Complaints/ComplaintAccessPage.jsx'));
const NewClaimPage = lazy(() => import('../pages/Expense/NewClaimPage.jsx'));
const MyClaimsPage = lazy(() => import('../pages/Expense/MyClaimsPage.jsx'));
const AdvancesPage = lazy(() => import('../pages/Expense/AdvancesPage.jsx'));
const TravelRequestsPage = lazy(() => import('../pages/Expense/TravelRequestsPage.jsx'));
const ApprovalsPage = lazy(() => import('../pages/Expense/ApprovalsPage.jsx'));
const ExpenseAllClaimsPage = lazy(() => import('../pages/Expense/AllClaimsPage.jsx'));
const ExpenseTeamsPage = lazy(() => import('../pages/Expense/ApprovalTeamsPage.jsx'));
const ExpenseReviewDeskPage = lazy(() => import('../pages/Expense/ReviewDeskPage.jsx'));
const ExpensePolicyPage = lazy(() => import('../pages/Expense/PolicySetupPage.jsx'));
const NewVisitingCardPage = lazy(() => import('../pages/VisitingCard/NewRequisitionPage.jsx'));
const MyVisitingCardsPage = lazy(() => import('../pages/VisitingCard/MyRequisitionsPage.jsx'));
const VcApprovalsPage = lazy(() => import('../pages/VisitingCard/VcApprovalsPage.jsx'));
const VcAdminPage = lazy(() => import('../pages/VisitingCard/VcAdminPage.jsx'));
const NotificationsPage = lazy(() => import('../pages/Notifications/NotificationsPage.jsx'));
const ReportsPage = lazy(() => import('../pages/Reports/ReportsPage.jsx'));
const AuditLogsPage = lazy(() => import('../pages/AuditLogs/AuditLogsPage.jsx'));


// Module pages shared by both consoles; paths match `path` in
// components/Sidebar/sidebarConfig.js SIDEBAR_FEATURES.
function moduleRoutes() {
  return [
    <Route key="dealers" path="dealers" element={<DealersDirectory />} />,
    <Route key="orders" path="orders" element={<OrdersPage />} />,
    <Route key="invoices" path="invoices" element={<InvoicesPage />} />,
    <Route key="payments" path="payments" element={<PaymentsPage />} />,
    <Route key="outstanding" path="outstanding" element={<OutstandingPage />} />,
    // <Route key="schemes" path="schemes" element={<SchemesPage />} />,
    <Route key="dealer-unlocking" path="dealer-unlocking" element={<CreditApprovalPage />} />,
    // Customer/Vendor Requisition: one page per submenu item; "customer-requisition" alone opens the first one this person may use.
    <Route key="customer-requisition" path="customer-requisition" element={<CvrHome />} />,
    <Route key="customer-requisition-customer" path="customer-requisition/customer" element={<CustomerRequisitionPage key="Customer" partyType="Customer" />} />,
    <Route key="customer-requisition-vendor" path="customer-requisition/vendor" element={<CustomerRequisitionPage key="Vendor" partyType="Vendor" />} />,
    <Route key="it-peripherals" path="it-peripherals" element={<ItPeripheralsPage />} />,
    <Route key="warranty" path="warranty" element={<WarrantyPage />} />,
    // <Route key="documents" path="documents" element={<DocumentsPage />} />,
    <Route key="queries" path="queries" element={<QueriesPage />} />,
    // Complaints has one page per submenu item; "complaints" alone opens the
    // first page this person may use.
    <Route key="complaints" path="complaints" element={<ComplaintsPage />} />,
    <Route key="complaints-new" path="complaints/new" element={<FileComplaintPage />} />,
    <Route key="complaints-edit" path="complaints/edit/:id" element={<FileComplaintPage />} />,
    <Route key="complaints-history" path="complaints/history" element={<ComplaintHistoryPage />} />,
    <Route key="complaints-approvals" path="complaints/approvals" element={<ComplaintApprovalsPage />} />,
    <Route key="complaints-settings" path="complaints/settings" element={<ComplaintSettingsPage />} />,
    <Route key="complaints-access" path="complaints/access" element={<ComplaintAccessPage />} />,
    // Expense: one page per submenu item; "expense" alone opens New Claim.
    <Route key="expense" path="expense" element={<Navigate to="new" replace />} />,
    <Route key="expense-new" path="expense/new" element={<NewClaimPage />} />,
    <Route key="expense-claims" path="expense/claims" element={<MyClaimsPage />} />,
    <Route key="expense-advances" path="expense/advances" element={<AdvancesPage />} />,
    <Route key="expense-travel" path="expense/travel" element={<TravelRequestsPage />} />,
    <Route key="expense-approvals" path="expense/approvals" element={<ApprovalsPage />} />,
    // HR, HR Head, Accounts and Super Admin. Each page checks the role itself; Row Level Security checks it again.
    <Route key="expense-desk" path="expense/desk" element={<ExpenseReviewDeskPage />} />,
    // Super Admin only. Each page checks the right itself and the database checks it again.
    <Route key="expense-all-claims" path="expense/all-claims" element={<ExpenseAllClaimsPage />} />,
    <Route key="expense-teams" path="expense/teams" element={<ExpenseTeamsPage />} />,
    // HR team, HR Head and Super Admin: policy values, employees' vehicles, petrol rates, routing.
    <Route key="expense-policy" path="expense/policy" element={<ExpensePolicyPage />} />,
    // Visiting Card: one page per submenu item; "visiting-card" alone opens New Requisition.
    <Route key="visiting-card" path="visiting-card" element={<Navigate to="new" replace />} />,
    <Route key="visiting-card-new" path="visiting-card/new" element={<NewVisitingCardPage />} />,
    <Route key="visiting-card-mine" path="visiting-card/requisitions" element={<MyVisitingCardsPage />} />,
    <Route key="visiting-card-approvals" path="visiting-card/approvals" element={<VcApprovalsPage />} />,
    <Route key="visiting-card-admin" path="visiting-card/admin" element={<VcAdminPage />} />,
    <Route key="notifications" path="notifications" element={<NotificationsPage />} />,
    <Route key="reports" path="reports" element={<ReportsPage />} />,
    <Route key="audit-logs" path="audit-logs" element={<AuditLogsPage />} />,
    <Route key="simulator" path="simulator" element={<SimulatorDashboard />} />,
    <Route key="coming-soon" path="coming-soon" element={<ComingSoon />} />,
  ];
}


// session is confirmed to exist (the ProtectedRoute wrapping it already sent
// anyone unauthenticated to /login before this ever renders).
function RoleHomeRedirect() {
  const { user } = useAuth();
  return <Navigate to={roleHome(user?.roles)} replace />;
}

// The address "/" is also where the links in credit approval emails land
// (/?approval_token=... and /?query_token=...). Those open without a sign-in,
// so they are checked before the normal "go to your home page" redirect.
function RootEntry() {
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  const kind = params.get('approval_token') ? 'approval' : params.get('query_token') ? 'reply' : null;
  if (kind) {
    const link = kind === 'approval'
      ? { kind, token: params.get('approval_token'), action: params.get('action') }
      : { kind, token: params.get('query_token') };
    return <EmailLinkLanding link={link} />;
  }
  return (
    <ProtectedRoute>
      <RoleHomeRedirect />
    </ProtectedRoute>
  );
}

// The link in complaint emails: /open-complaint?page=approvals|history&id=<complaint id>. It needs a sign-in
// (the login page sends the person back here), then opens that page of the Complaints module
// under their own console (/admin or /superadmin).
function OpenComplaint() {
  const { user } = useAuth();
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  const page = params.get('page') === 'history' ? 'history' : 'approvals';
  const id = params.get('id');
  const query = id ? `?id=${encodeURIComponent(id)}` : '';
  return <Navigate to={`${roleHome(user?.roles)}/complaints/${page}${query}`} replace />;
}

// Employee app routes. Dealers use the separate dealer-frontend app; both
// apps share the same Supabase backend.
export default function AppRoutes() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/login" element={<EmployeeLogin />} />

       
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute allowedRoles={['VENDOR']}>
              <Dashboard />
            </ProtectedRoute>
          }
        />


      
        {/* Printable certificate, outside the portal frame. Row Level Security
            decides which certificates each role can open. Dealers print from the
            dealer-frontend app. */}
        <Route
          path="/print/warranty/:id"
          element={
            <ProtectedRoute allowedRoles={['ADMIN', 'SUPERADMIN']}>
              <CertificatePrintPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<AdminOverview />} />
          {/* Only an Employee given the Users feature sees the link. The manage-users function enforces it. */}
          <Route path="users" element={<UsersPage />} />
          {moduleRoutes()}
        </Route>

        <Route
          path="/superadmin"
          element={
            <ProtectedRoute allowedRoles={['SUPERADMIN']}>
              <SuperAdminLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<SuperAdminOverview />} />
          <Route path="users" element={<UsersPage />} />
          {moduleRoutes()}
        </Route>

      
        <Route
          path="/open-complaint"
          element={
            <ProtectedRoute>
              <OpenComplaint />
            </ProtectedRoute>
          }
        />
        <Route path="/" element={<RootEntry />} />
        <Route
          path="*"
          element={
            <ProtectedRoute>
              <RoleHomeRedirect />
            </ProtectedRoute>
          }
        />
      </Routes>
    </Suspense>
  );
}

// Customer/Vendor Requisition with no page named: Customer if allowed, else Vendor.
function CvrHome() {
  const { user } = useAuth();
  const pages = cvrPages(user?.roles?.[0], user?.permissions || []);
  return <Navigate to={pages.customer || !pages.vendor ? 'customer' : 'vendor'} replace />;
}
