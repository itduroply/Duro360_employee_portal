import { useEffect, useState } from 'react';
import ModulePage from '../../components/ModulePage/ModulePage.jsx';
import Alert from '../../components/common/Alert.jsx';
import Button from '../../components/common/Button.jsx';
import { expenseApi } from '../../api/expenseApi.js';
import { usersApi } from '../../api/usersApi';
import { TeamCard } from '../Complaints/ComplaintApprovalSettings.jsx';

// The three teams a claim passes after the Reporting Manager. Any one person
// in the team can decide the step.
const TEAMS = [
  {
    role: 'HR',
    title: 'HR team',
    description: 'Claims within policy come here after the Reporting Manager approves.',
    emptyText: 'Nobody is in the HR team. Claims within policy will wait at the HR step.',
  },
  {
    role: 'HR_HEAD',
    title: 'HR Head team',
    description: 'Claims against policy (Variance or Exception) come here after the Reporting Manager approves, in place of the HR team.',
    emptyText: 'Nobody is in the HR Head team. Claims against policy will wait at the HR Head step.',
  },
  {
    role: 'ACCOUNTS',
    title: 'Accounts team',
    description: 'Every claim comes here after HR or the HR Head approves. The Accounts approval is the last one.',
    emptyText: 'Nobody is in the Accounts team. Claims will wait at the Accounts step.',
  },
];

const codeOf = (value) => String(value ?? '').trim().toUpperCase();

export default function ApprovalTeamsPage() {
  const [teams, setTeams] = useState({ HR: [], HR_HEAD: [], ACCOUNTS: [] });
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
        const next = { HR: [], HR_HEAD: [], ACCOUNTS: [] };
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
    <ModulePage title="Approval Teams" description="Route of a claim: Reporting Manager, then HR (HR Head if against policy), then Accounts." live>
      {loading ? (
        <p className="text-theme-sm text-gray-500">Loading teams…</p>
      ) : (
        <div className="space-y-6">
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
