import { useEffect, useState } from 'react';
import Button from '../../components/common/Button.jsx';
import Modal from '../../components/common/Modal.jsx';
import { addRouting, listRouting, removeRouting, setRoutingStatus } from './api/cvrApi.js';
import { FIELD, FIELD_OK } from './ui.jsx';

// Departments per requisition. Vendor has Accounts, then EDP.
const ROLES = { customer_requisition: ['Accounts', 'MIS', 'VP', 'EDP'], vendor_requisition: ['Accounts', 'EDP'] };
const ORDER = {
  customer_requisition: 'Order: Accounts → MIS level 1 → VP → MIS level 2 → MIS level 3 → EDP. MIS levels 2 and 3 are optional.',
  vendor_requisition: 'Order: Accounts (one or more levels) → EDP, who adds the Vendor Code.',
};
const TITLE = { customer_requisition: 'Customer Requisition', vendor_requisition: 'Vendor Requisition' };
// Level 0 = acts at every level of the department. MIS has levels 1–3; Accounts may have several layers.
const LEVELS = { Accounts: [0, 1, 2, 3], MIS: [0, 1, 2, 3], VP: [0], EDP: [0] };
const levelText = (l) => (Number(l) === 0 ? 'All levels' : `Level ${l}`);

// Super Admin: who approves Customer or Vendor Requisitions (app_approval_routing).
export default function ApproversModal({ open, people, notify, onClose, appKey = 'customer_requisition' }) {
  const [rows, setRows] = useState([]);
  const [state, setState] = useState({ loading: false, error: '' });
  const [draft, setDraft] = useState({ userId: '', role: 'Accounts', level: 0 });
  const [busy, setBusy] = useState(false);

  async function load() {
    setState({ loading: true, error: '' });
    try {
      setRows(await listRouting(appKey));
      setState({ loading: false, error: '' });
    } catch (err) {
      setState({ loading: false, error: err.message });
    }
  }

  useEffect(() => {
    if (open) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, appKey]);

  async function run(fn, okText) {
    setBusy(true);
    try {
      await fn();
      if (okText) notify(okText, 'success');
      await load();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  const add = () => {
    if (!draft.userId) return notify('Pick an employee.', 'error');
    return run(() => addRouting(draft.userId, draft.role, draft.level, appKey), 'Approver added');
  };

  return (
    <Modal open={open} size="2xl" title={`Approvers — ${TITLE[appKey]}`} onClose={onClose} footer={<Button variant="secondary" onClick={onClose}>Close</Button>}>
      <p className="mb-3 text-theme-xs text-gray-500">
        {ORDER[appKey]} &quot;All levels&quot; means the person acts at every level of that department.
      </p>

      <div className="mb-4 grid grid-cols-1 gap-2 md:grid-cols-[2fr_1fr_1fr_auto]">
        <select className={`${FIELD} ${FIELD_OK}`} value={draft.userId} onChange={(e) => setDraft((d) => ({ ...d, userId: e.target.value }))}>
          <option value="">— Select employee —</option>
          {people.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
        <select className={`${FIELD} ${FIELD_OK}`} value={draft.role} onChange={(e) => setDraft((d) => ({ ...d, role: e.target.value, level: 0 }))}>
          {ROLES[appKey].map((r) => <option key={r}>{r}</option>)}
        </select>
        <select className={`${FIELD} ${FIELD_OK}`} value={draft.level} onChange={(e) => setDraft((d) => ({ ...d, level: Number(e.target.value) }))}>
          {LEVELS[draft.role].map((l) => <option key={l} value={l}>{levelText(l)}</option>)}
        </select>
        <Button size="sm" onClick={add} disabled={busy}>+ Add</Button>
      </div>

      {state.error && <p className="mb-2 text-theme-xs text-error-600">{state.error}</p>}
      <div className="overflow-x-auto rounded-xl border border-gray-200">
        <table className="w-full text-left text-theme-sm">
          <thead className="bg-gray-50 text-theme-xs text-gray-500">
            <tr>
              <th className="px-3 py-2">Department</th>
              <th className="px-3 py-2">Level</th>
              <th className="px-3 py-2">Employee</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {state.loading && <tr><td colSpan={5} className="px-3 py-4 text-center text-gray-400">Loading…</td></tr>}
            {!state.loading && rows.length === 0 && <tr><td colSpan={5} className="px-3 py-4 text-center text-gray-400">No approvers yet.</td></tr>}
            {!state.loading &&
              rows.map((r) => (
                <tr key={r.id} className="border-t border-gray-100">
                  <td className="px-3 py-2">{r.role_type}</td>
                  <td className="px-3 py-2">{levelText(r.level)}</td>
                  <td className="px-3 py-2">{r.name}{r.employee_id ? ` (${r.employee_id})` : ''}</td>
                  <td className="px-3 py-2">
                    <span className={r.status === 'Active' ? 'text-success-600' : 'text-gray-400'}>{r.status}</span>
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex gap-1.5">
                      <Button variant="secondary" size="sm" disabled={busy} onClick={() => run(() => setRoutingStatus(r.id, r.status === 'Active' ? 'Inactive' : 'Active'))}>
                        {r.status === 'Active' ? 'Deactivate' : 'Activate'}
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        disabled={busy}
                        onClick={() => window.confirm(`Remove ${r.name} as ${r.role_type} approver?`) && run(() => removeRouting(r.id), 'Approver removed')}
                      >
                        ✕
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </Modal>
  );
}
