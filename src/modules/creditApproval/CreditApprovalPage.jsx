import { useEffect, useState } from 'react';
import PageHeader from '../../components/common/PageHeader.jsx';
import TabBar from '../../components/ModulePage/TabBar.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { theme } from '../../theme/themes.js';
import { CREDIT_ROLES } from './lib/format.js';
import { creditApi } from './api/creditApi.js';
import ApproverPanel from './ApproverPanel.jsx';
import CreditUsersPanel from './CreditUsersPanel.jsx';
import EdpPanel from './EdpPanel.jsx';
import PermanentApproversPanel from './PermanentApproversPanel.jsx';
import RequesterPanel from './RequesterPanel.jsx';

// What each credit role sees. Credit Users is added for a Super Admin.
const ROLE_TABS = {
  requester: ['All Requests', 'Add Request'],
  approver: ['Inbox', 'History'],
  edp: ['All Requests'],
  godown: ['All Requests'],
};
const USERS_TAB = 'Credit Users';
const ROLE_LABELS = { requester: 'Requester', approver: 'Approver', edp: 'EDP', godown: 'Godown' };

// Dealer Unlocking: credit approval for dealers. Requester, Approver, EDP and
// Godown each get their own tabs. Godown sees the EDP screen, view only. The role comes from the person's credit approval
// record. A person can hold more than one role (for example Requester + EDP): then a role switch is shown
// above the tabs. The rules behind every action live in the credit Edge Functions.
export default function CreditApprovalPage() {
  const { user } = useAuth();
  const isSuperAdmin = Boolean(user?.roles?.includes('SUPERADMIN'));

  const [role, setRole] = useState(null); // the role being viewed now
  const [roles, setRoles] = useState([]); // every credit role this person holds
  const [loadingRole, setLoadingRole] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('');
  const [userRole, setUserRole] = useState(CREDIT_ROLES[0]);

  useEffect(() => {
    let cancelled = false;
    creditApi
      .getUserRole()
      .then(({ role: r, roles: all }) => {
        if (cancelled) return;
        setRoles((all?.length ? all : [r]).filter((x) => ROLE_TABS[x]));
        setRole(r);
        setTab(ROLE_TABS[r]?.[0] ?? USERS_TAB);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.message || 'Could not find your credit approval role.');
        setTab(USERS_TAB);
      })
      .finally(() => !cancelled && setLoadingRole(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const tabs = [...(ROLE_TABS[role] ?? []), ...(isSuperAdmin ? [USERS_TAB] : [])];

  const switchRole = (label) => {
    const next = Object.keys(ROLE_LABELS).find((k) => ROLE_LABELS[k] === label);
    if (!next || next === role) return;
    setRole(next);
    setTab(ROLE_TABS[next][0]);
  };

  let body = null;
  if (tab === USERS_TAB && isSuperAdmin) body = (
    <>
      <div className="mb-5">
        <p className="mb-2 text-theme-xs font-semibold uppercase tracking-wide text-gray-500">Add and manage</p>
        <TabBar tabs={CREDIT_ROLES} active={userRole} onChange={setUserRole} />
      </div>
      {userRole === 'Approver' && <PermanentApproversPanel />}
      <CreditUsersPanel key={userRole} role={userRole} />
    </>
  );
  else if (role === 'requester') body = <RequesterPanel tab={tab} onTab={setTab} />;
  else if (role === 'approver') body = <ApproverPanel tab={tab} />;
  else if (role === 'edp') body = <EdpPanel />;
  else if (role === 'godown') body = <EdpPanel readOnly />;

  return (
    <div className={theme.ui.pageCard}>
      <PageHeader title="Dealer Unlocking"/>

      {loadingRole && <p className="text-theme-sm text-gray-500">Loading…</p>}

      {!loadingRole && error && !role && (
        <div className="mb-5 rounded-xl border border-warning-300 bg-warning-50 p-4 text-sm text-gray-700">
          {isSuperAdmin
            ? 'You have no credit approval role yourself. You can still add and manage employees under Credit Users.'
            : `${error} Ask the administrator to add you to credit approval.`}
        </div>
      )}

      {roles.length > 1 && (
        <div className="mb-4">
          <p className="mb-2 text-theme-xs font-semibold uppercase tracking-wide text-gray-500">View as</p>
          <TabBar tabs={roles.map((r) => ROLE_LABELS[r])} active={ROLE_LABELS[role]} onChange={switchRole} />
        </div>
      )}

      {tabs.length > 0 && (
        <div className="mb-5">
          <TabBar tabs={tabs} active={tab} onChange={setTab} />
        </div>
      )}

      {body}
    </div>
  );
}
