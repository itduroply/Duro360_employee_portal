import { useEffect, useState } from 'react';
import ModulePage from '../../components/ModulePage/ModulePage.jsx';
import Alert from '../../components/common/Alert.jsx';
import Button from '../../components/common/Button.jsx';
import { expenseApi } from '../../api/expenseApi.js';
import { usersApi } from '../../api/usersApi';
import { TeamCard } from '../Complaints/ComplaintApprovalSettings.jsx';

// The teams a claim passes after the Reporting Manager. Any one person in a
// team can act on the step.
const TEAMS = [
  {
    role: 'HR',
    title: 'HR team',
    description: 'Claims within policy come here after the Reporting Manager approves.',
    emptyText: 'Nobody is in the HR team. Claims within policy will wait at the HR step.',
  },
  {
    role: 'HR_HEAD',
    title: 'HR Head',
    description: 'Claims against policy (Variance or Exception) come here after the Reporting Manager approves, in place of the HR team.',
    emptyText: 'Nobody is in the HR Head team. Claims against policy will wait at the HR Head step.',
  },
  {
    role: 'ACCOUNTS_L1',
    title: 'Accounts Level 1',
    description: 'Checks every claim after HR or the HR Head. After Level 2 approves, the same team makes the payment and marks it done.',
    emptyText: 'Nobody is in Accounts Level 1. Claims will wait at the Accounts Level 1 step.',
  },
  {
    role: 'ACCOUNTS_L2',
    title: 'Accounts Level 2',
    description: 'Approves the claim after Accounts Level 1 has checked it. The same person cannot act at both levels on one claim.',
    emptyText: 'Nobody is in Accounts Level 2. Claims will wait at the Accounts Level 2 step.',
  },
];

// The route as a row of numbered stops.
const ROUTE = [
  { label: 'Reporting Manager', sub: 'From the HR file' },
  { label: 'HR / HR Head', sub: 'HR Head if against policy' },
  { label: 'Accounts Level 1', sub: 'Checks lines and bills' },
  { label: 'Accounts Level 2', sub: 'Approves' },
  { label: 'Accounts Level 1', sub: 'Payment done · closed' },
];

function RouteStrip() {
  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6">
      <p className="text-theme-xs font-semibold uppercase tracking-wider text-gray-400">Claim route</p>
      <ol className="mt-4 grid gap-3 sm:grid-cols-5">
        {ROUTE.map((r, i) => (
          <li key={i} className="relative flex items-start gap-3 sm:flex-col sm:gap-2">
            <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-theme-sm font-semibold ${i === ROUTE.length - 1 ? 'bg-success-500 text-white' : 'bg-brand-50 text-brand-600 ring-1 ring-brand-100'}`}>{i + 1}</span>
            {i < ROUTE.length - 1 && <span className="absolute left-10 right-0 top-4 hidden h-px bg-gray-200 sm:block" aria-hidden="true" />}
            <div>
              <p className="text-theme-sm font-semibold text-gray-800">{r.label}</p>
              <p className="text-theme-xs text-gray-500">{r.sub}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

const codeOf = (value) => String(value ?? '').trim().toUpperCase();

export default function ApprovalTeamsPage() {
  const [teams, setTeams] = useState({ HR: [], HR_HEAD: [], ACCOUNTS_L1: [], ACCOUNTS_L2: [] });
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  // Add and Remove only change this screen. Nothing is stored until Save teams works.
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([expenseApi.adminTeam(), usersApi.listEmployees(), usersApi.listAdmins()])
      .then(([members, employees, admins]) => {
        if (cancelled) return;
        // Only people with an employee code can hold a step.
        const all = [...(employees.users ?? []), ...(admins.users ?? [])].filter((u) => u.status === 'ACTIVE' && codeOf(u.employee_id));
        const byCode = new Map(all.map((p) => [codeOf(p.employee_id), p]));
        const next = { HR: [], HR_HEAD: [], ACCOUNTS_L1: [], ACCOUNTS_L2: [] };
        for (const m of members) {
          const p = byCode.get(codeOf(m.employeeCode));
          next[m.role]?.push(p
            ? { id: p.id, name: p.name, email: p.email, employeeId: p.employee_id, active: true }
            : { id: `code:${m.employeeCode}`, name: m.name || m.employeeCode, employeeId: m.employeeCode, active: false });
        }
        setTeams(next);
        setPeople(all);
      })
      .catch((err) => !cancelled && setError(err.message || 'Could not load the teams.'))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, []);

  const setTeam = (role) => (value) => {
    setDirty(true);
    setNotice('');
    setTeams((t) => ({ ...t, [role]: typeof value === 'function' ? value(t[role]) : value }));
  };

  async function save() {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await expenseApi.saveAdminTeam(Object.fromEntries(TEAMS.map((t) => [t.role, teams[t.role].map((m) => codeOf(m.employeeId))])));
      setNotice('Teams saved. Claims waiting at a team step now show to the new team members.');
      setDirty(false);
    } catch (err) {
      setError(err.message || 'The teams could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModulePage title="Approval Teams" description="Choose who works at each step of a claim." live>
      {loading ? (
        <p className="text-theme-sm text-gray-500">Loading teams…</p>
      ) : (
        <div className="space-y-6">
          <RouteStrip />
          {error && <Alert variant="error">{error}</Alert>}
          {notice && <Alert variant="success">{notice}</Alert>}
          {TEAMS.map((t) => (
            <TeamCard
              key={t.role}
              id={`expense-${t.role}`}
              title={t.title}
              description={t.description}
              emptyText={t.emptyText}
              members={teams[t.role]}
              setMembers={setTeam(t.role)}
              people={people}
            />
          ))}
          <div className="flex items-center justify-end gap-3">
            {dirty && <span className="text-theme-xs text-warning-700">Changes not saved yet.</span>}
            <Button onClick={save} isLoading={saving} disabled={!dirty}>Save teams</Button>
          </div>
        </div>
      )}
    </ModulePage>
  );
}
