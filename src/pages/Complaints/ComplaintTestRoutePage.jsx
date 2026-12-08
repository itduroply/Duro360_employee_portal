import { useEffect, useMemo, useState } from 'react';
import ModulePage from '../../components/ModulePage/ModulePage.jsx';
import Alert from '../../components/common/Alert.jsx';
import Button from '../../components/common/Button.jsx';
import Select from '../../components/common/Select.jsx';
import { complaintsApi } from '../../api/complaintsApi';
import { usersApi } from '../../api/usersApi';
import ComplaintGate from './ComplaintGate.jsx';

// TEMPORARY. For testing only: the Super Admin picks, by hand, who the approvers are for
// the complaints filed by one test person. The reporting line set by HR is not touched.
// Press Clear when testing is over. See migration 20261203160000_complaint_test_route.sql.
const ROLES = [
  { key: 'FILER', label: 'Filer (also the Coordinator)', hint: 'The test complaints are filed by this person.' },
  { key: 'L1', label: 'L1 (reporting manager)', hint: 'First approver, after the Coordinator.' },
  { key: 'L2', label: 'L2', hint: 'Approves values up to the level 2 band.' },
  { key: 'L3', label: 'L3', hint: 'Approves values up to the level 3 band.' },
  { key: 'L4', label: 'L4', hint: 'Approves values above the level 3 band.' },
  { key: 'FACTORY', label: 'Factory team', hint: 'Used for complaints above ₹50,000.' },
  { key: 'ACCOUNTS', label: 'Accounts team', hint: 'Processes the CN and closes the complaint.' },
];

function TestRouteForm() {
  const [people, setPeople] = useState([]);
  const [picks, setPicks] = useState({});
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let cancelled = false;
    Promise.all([complaintsApi.testRoute(), usersApi.listEmployees(), usersApi.listAdmins()])
      .then(([rows, employees, admins]) => {
        if (cancelled) return;
        const all = [...(employees.users ?? []), ...(admins.users ?? [])].filter((u) => u.status === 'ACTIVE');
        // The same person can be in both lists.
        setPeople([...new Map(all.map((u) => [u.id, u])).values()].sort((a, b) => String(a.name).localeCompare(String(b.name))));
        setPicks(Object.fromEntries(rows.map((r) => [r.role, r.profileId])));
        setSaved(rows.length > 0);
      })
      .catch((err) => !cancelled && setError(err.message || 'Could not load the test routing.'))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const byId = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
  const set = (role, id) => {
    setPicks((p) => ({ ...p, [role]: id }));
    setNotice('');
    setError('');
  };

  async function save() {
    if (!picks.FILER) {
      setError('Choose the filer first.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await complaintsApi.saveTestRoute(picks);
      setSaved(true);
      setNotice('Test routing is on. Complaints filed by the test filer now go only to the people above.');
    } catch (err) {
      setError(err.message || 'Could not save.');
    } finally {
      setBusy(false);
    }
  }

  async function clear() {
    setBusy(true);
    setError('');
    try {
      await complaintsApi.clearTestRoute();
      setPicks({});
      setSaved(false);
      setNotice('Test routing is cleared. Every complaint follows the normal reporting line again.');
    } catch (err) {
      setError(err.message || 'Could not clear.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className="py-10 text-center text-theme-sm text-gray-500">Loading…</p>;

  return (
    <div className="space-y-5">
      <Alert variant="warning">
        For testing only. Complaints filed by the Filer below go to the people you choose, not to the people in the reporting line. Complaints from everyone else are not affected. Press Clear when testing is over.
      </Alert>
      {notice && <Alert variant="success">{notice}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}
      <p className={`text-theme-sm font-medium ${saved ? 'text-warning-700' : 'text-gray-500'}`}>
        {saved ? 'Test routing is ON.' : 'Test routing is OFF. Nothing is set.'}
      </p>

      <div className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6">
        <div className="grid grid-cols-1 gap-x-6 gap-y-4 md:grid-cols-2">
          {ROLES.map((r) => (
            <div key={r.key}>
              <Select id={`test-route-${r.key}`} label={r.label} value={picks[r.key] ?? ''} onChange={(e) => set(r.key, e.target.value)}>
                <option value="">— not set —</option>
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}{p.employee_id ? ` (${p.employee_id})` : ''}
                  </option>
                ))}
              </Select>
              <p className="mt-1.5 text-theme-xs text-gray-500">
                {picks[r.key] && byId.get(picks[r.key])?.email ? byId.get(picks[r.key]).email : r.hint}
              </p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-theme-xs text-gray-500">
          A level that is not set has nobody. A test complaint that needs it will wait, and no real person is asked. The amount bands are the same as in Approval Settings.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button onClick={save} isLoading={busy}>Save test routing</Button>
          <Button variant="secondary" onClick={clear} disabled={busy || !saved}>Clear</Button>
        </div>
      </div>
    </div>
  );
}

export default function ComplaintTestRoutePage() {
  return (
    <ModulePage title="Test Routing" live>
      <ComplaintGate need="superadmin">
        <TestRouteForm />
      </ComplaintGate>
    </ModulePage>
  );
}
