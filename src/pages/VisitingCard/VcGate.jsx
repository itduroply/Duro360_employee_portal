import { useOutletContext } from 'react-router-dom';
import Alert from '../../components/common/Alert.jsx';

const MESSAGES = {
  approve: 'No visiting card requisition has come to you for approval yet.',
  admin: 'Only a Visiting Card admin can open this page. Ask the Super Admin to add you.',
  superadmin: 'Only the Super Admin can open this page.',
};

// The Visiting Card rights the console layout worked out, and a way to read them again.
export function useVcRights() {
  const context = useOutletContext() ?? {};
  return {
    access: context.vcAccess ?? null,
    rights: context.vcRights ?? { canApprove: false, isAdmin: false, isSuperAdmin: false },
    refresh: context.refreshVcAccess ?? (() => {}),
  };
}

// Shows the page only to people with the right `need`: approve, admin or superadmin.
export default function VcGate({ need, children }) {
  const { access, rights } = useVcRights();
  const allowed = need === 'approve' ? rights.canApprove : need === 'admin' ? rights.isAdmin : rights.isSuperAdmin;
  if (!allowed && !access && !rights.isSuperAdmin) {
    return <p className="py-10 text-center text-theme-sm text-gray-500">Checking your access…</p>;
  }
  if (!allowed) return <Alert variant="info">{MESSAGES[need]}</Alert>;
  return children;
}
