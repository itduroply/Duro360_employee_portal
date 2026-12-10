import { useCallback, useEffect, useMemo, useState } from 'react';
import Button from '../../components/common/Button.jsx';
import Modal from '../../components/common/Modal.jsx';
import { addItHead, listItHeads, loadPeople, removeItHead, setItHeadStatus } from './api/itrApi.js';
import { Avatar, INPUT } from './ui.jsx';

// Super Admin: who acts at the IT Head step (app_approval_routing, app_key 'it_peripherals').
export default function ItHeadsModal({ open, notify, onClose }) {
  const [rows, setRows] = useState([]);
  const [people, setPeople] = useState([]);
  const [pick, setPick] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setRows(await listItHeads());
    } catch (err) {
      notify(err.message, 'error');
    }
  }, [notify]);

  useEffect(() => {
    if (!open) return;
    load();
    if (!people.length) loadPeople().then(setPeople).catch((err) => notify(err.message, 'error'));
  }, [open, load, people.length, notify]);

  const taken = useMemo(() => new Set(rows.map((r) => r.user_id)), [rows]);

  async function act(fn, msg) {
    setBusy(true);
    try {
      await fn();
      if (msg) notify(msg, 'success');
      await load();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} size="lg" title="IT Heads" subtitle="They approve at step 2 and issue the items. The Super Admin can always act." onClose={onClose} locked={busy}>
      <div className="flex flex-col gap-2 sm:flex-row">
        <select className={INPUT} value={pick} onChange={(e) => setPick(e.target.value)} aria-label="Employee to add">
          <option value="">Select an employee…</option>
          {people
            .filter((p) => !taken.has(p.id))
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {p.employee_id ? ` (${p.employee_id})` : ''}
                {p.designation ? ` — ${p.designation}` : ''}
              </option>
            ))}
        </select>
        <Button
          disabled={!pick || busy}
          onClick={() =>
            act(async () => {
              await addItHead(pick);
              setPick('');
            }, 'IT Head added')
          }
          className="shrink-0"
        >
          + Add
        </Button>
      </div>

      <ul className="mt-4 divide-y divide-gray-100 rounded-2xl border border-gray-200">
        {rows.length === 0 && <li className="px-4 py-6 text-center text-theme-sm text-gray-400">No IT Head yet. Until one is added, the Super Admin acts at the IT step.</li>}
        {rows.map((r) => (
          <li key={r.id} className="flex items-center gap-3 px-4 py-3">
            <Avatar name={r.name} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-theme-sm font-medium text-gray-800">{r.name}</p>
              <p className="font-mono text-theme-xs text-gray-400">{r.employee_id}</p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => act(() => setItHeadStatus(r.id, r.status === 'Active' ? 'Inactive' : 'Active'))}
              className={`rounded-full px-2.5 py-0.5 text-theme-xs font-medium ${r.status === 'Active' ? 'bg-success-50 text-success-700' : 'bg-gray-100 text-gray-500'}`}
              title="Click to switch"
            >
              {r.status}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => window.confirm(`Remove ${r.name} as IT Head?`) && act(() => removeItHead(r.id), 'IT Head removed')}
              className="rounded-lg px-2 py-1 text-theme-sm text-error-500 hover:bg-error-50"
              aria-label={`Remove ${r.name}`}
            >
              ✕
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
