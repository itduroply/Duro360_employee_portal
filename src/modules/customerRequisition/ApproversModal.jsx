import { useEffect, useMemo, useRef, useState } from 'react';
import Button from '../../components/common/Button.jsx';
import Modal from '../../components/common/Modal.jsx';
import { addRouting, listRouting, removeRouting, setRoutingStatus } from './api/cvrApi.js';
import { FIELD, FIELD_OK } from './ui.jsx';

// Departments per requisition, in approval order. Several people per department: any one of them acts.
const ROLES = { customer_requisition: ['MIS', 'VP', 'Accounts', 'EDP'], vendor_requisition: ['Accounts', 'EDP'] };
const ORDER = {
  customer_requisition: 'Order: MIS → VP → Accounts (one or more levels) → EDP, who adds the ERP Code. You can add several people to each step; any one of them can approve.',
  vendor_requisition: 'Order: Accounts (one or more levels) → EDP, who adds the Vendor Code.',
};
const TITLE = { customer_requisition: 'Customer Requisition', vendor_requisition: 'Vendor Requisition' };
// Level 0 = acts at every level of the department. Only Accounts may have several layers.
const LEVELS = { Accounts: [0, 1, 2, 3], MIS: [0], VP: [0], EDP: [0] };
const levelText = (l) => (Number(l) === 0 ? 'All levels' : `Level ${l}`);

// Super Admin: who approves Customer or Vendor Requisitions (app_approval_routing).
export default function ApproversModal({ open, people, notify, onClose, appKey = 'customer_requisition' }) {
  const [rows, setRows] = useState([]);
  const [state, setState] = useState({ loading: false, error: '' });
  const [draft, setDraft] = useState({ userIds: [], role: ROLES[appKey][0], level: 0 });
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
    const ids = draft.userIds;
    if (!ids.length) return notify('Pick at least one employee.', 'error');
    return run(async () => {
      // One at a time, so a failure names the person and the ones before it stay added.
      for (const id of ids) {
        try {
          await addRouting(id, draft.role, draft.level, appKey);
        } catch (err) {
          const who = people.find((p) => String(p.id) === String(id))?.label || 'an employee';
          throw new Error(`${who}: ${err.message}`);
        }
      }
      setDraft((d) => ({ ...d, userIds: [] }));
    }, ids.length === 1 ? 'Approver added' : `${ids.length} approvers added`);
  };

  return (
    <Modal open={open} size="2xl" title={`Approvers — ${TITLE[appKey]}`} onClose={onClose} footer={<Button variant="secondary" onClick={onClose}>Close</Button>}>
      <p className="mb-3 text-theme-xs text-gray-500">
        {ORDER[appKey]} &quot;All levels&quot; means the person acts at every level of that department.
      </p>

      <div className="mb-4 grid grid-cols-1 gap-2 md:grid-cols-[2fr_1fr_1fr_auto]">
        <PersonSearch people={people} value={draft.userIds} onChange={(ids) => setDraft((d) => ({ ...d, userIds: ids }))} />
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

// Type a name or employee code and tick one or more people.
function PersonSearch({ people, value, onChange }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const box = useRef(null);
  const chosen = useMemo(() => new Set(value.map(String)), [value]);

  const matches = useMemo(() => {
    const t = q.trim().toLowerCase();
    const list = t ? people.filter((p) => String(p.label || '').toLowerCase().includes(t)) : people;
    return list.slice(0, 50);
  }, [people, q]);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  function toggle(p) {
    const id = String(p.id);
    onChange(chosen.has(id) ? value.filter((v) => String(v) !== id) : [...value, id]);
  }

  function onKey(e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setHi((h) => Math.min(h + 1, matches.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
    else if (e.key === 'Enter' && open && matches[hi]) { e.preventDefault(); toggle(matches[hi]); }
    else if (e.key === 'Escape') setOpen(false);
  }

  const picked = people.filter((p) => chosen.has(String(p.id)));

  return (
    <div ref={box} className="relative">
      <span className="pointer-events-none absolute left-3 top-5 -translate-y-1/2 text-gray-400" aria-hidden="true">
        <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4"><circle cx="9" cy="9" r="6" stroke="currentColor" strokeWidth="1.8" /><path d="m14 14 3.5 3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
      </span>
      <input
        className={`${FIELD} ${FIELD_OK} pl-9 ${picked.length ? 'pr-24' : ''}`}
        placeholder="Search name or employee code"
        value={q}
        onFocus={() => setOpen(true)}
        onKeyDown={onKey}
        onChange={(e) => { setQ(e.target.value); setHi(0); setOpen(true); }}
      />
      {picked.length > 0 && (
        <button
          type="button"
          onClick={() => onChange([])}
          title="Clear all"
          className="absolute right-2 top-5 -translate-y-1/2 rounded-full bg-brand-50 px-2 py-0.5 text-[11.5px] font-semibold text-brand-600 hover:bg-brand-100"
        >
          {picked.length} selected ×
        </button>
      )}
      {picked.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {picked.map((p) => (
            <span key={p.id} className="inline-flex items-center gap-1 rounded-full bg-gray-100 py-0.5 pl-2.5 pr-1 text-[11.5px] text-gray-700">
              {p.label}
              <button type="button" aria-label={`Remove ${p.label}`} onClick={() => toggle(p)} className="rounded-full px-1 text-gray-400 hover:bg-gray-200 hover:text-gray-700">×</button>
            </span>
          ))}
        </div>
      )}
      {open && (
        <ul className="absolute left-0 right-0 top-11 z-30 max-h-64 overflow-y-auto rounded-xl border border-gray-200 bg-white py-1 shadow-theme-lg">
          {matches.length === 0 && <li className="px-3 py-2 text-theme-xs text-gray-400">No employee found</li>}
          {matches.map((p, i) => {
            const on = chosen.has(String(p.id));
            return (
              <li key={p.id}>
                <label
                  onMouseEnter={() => setHi(i)}
                  className={`flex cursor-pointer items-center gap-2.5 px-3 py-2 text-theme-sm ${i === hi ? 'bg-brand-50' : ''} ${on ? 'font-medium text-brand-700' : 'text-gray-700'}`}
                >
                  <input type="checkbox" checked={on} onChange={() => toggle(p)} className="h-4 w-4 shrink-0 rounded border-gray-300 accent-brand-500" />
                  <span className="truncate">{p.label}</span>
                </label>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
