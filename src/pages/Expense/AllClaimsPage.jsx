import { useCallback, useMemo, useState } from 'react';
import ModulePage, { KpiStrip, StatusChip } from '../../components/ModulePage/ModulePage.jsx';
import DataTable from '../../components/ModulePage/DataTable.jsx';
import Alert from '../../components/common/Alert.jsx';
import Modal from '../../components/common/Modal.jsx';
import { expenseApi } from '../../api/expenseApi.js';
import { money } from '../../utils/expensePolicy.js';
import { ResultPill, Skeleton, fmtDate, useLoad } from './expenseUi.jsx';
import { ClaimBody, CARD_LABEL } from './MyClaimsPage.jsx';

// Super Admin view of every submitted claim, grouped by where it waits.
const TABS = ['All', 'Reporting Manager', 'HR', 'HR Head', 'Accounts Level 1', 'Accounts Level 2', 'Payment', 'Paid', 'Returned', 'Rejected'];

// The step a pending claim waits at. Step 1 is the Reporting Manager (or the MD
// when the HR file has no manager). The later steps carry their team name as label.
function waitingAt(c) {
  if (c.status === 'Passed') return 'Payment';
  if (c.status !== 'Pending') return null;
  return c.stage === 0 ? 'Reporting Manager' : c.step_label;
}

function matchTab(c, tab) {
  if (tab === 'Paid') return c.status === 'Paid';
  if (tab === 'Returned' || tab === 'Rejected') return c.status === tab;
  return waitingAt(c) === tab;
}

const daysSince = (iso) => (iso ? Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86400000)) : null);

function ClaimDetail({ id }) {
  const fetchOne = useCallback(() => expenseApi.getForReview('claim', id), [id]);
  const { data, loading, error } = useLoad(fetchOne);
  if (error) return <Alert variant="error">{error}</Alert>;
  if (loading || !data) return <Skeleton rows={4} />;
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2">
        <StatusChip status={data.status} />
        {data.result && <ResultPill result={data.result} />}
        {data.cycle > 1 && <span className="text-theme-xs text-gray-500">Cycle {data.cycle}</span>}
      </div>
      <ClaimBody claim={data} />
    </div>
  );
}

export default function AllClaimsPage() {
  const fetchAll = useCallback(() => expenseApi.adminClaims(), []);
  const { data, loading, error } = useLoad(fetchAll, true, { live: true });
  const [open, setOpen] = useState(null);
  const rows = useMemo(() => data ?? [], [data]);
  const count = (tab) => rows.filter((c) => matchTab(c, tab)).length;

  const columns = [
    { key: 'number', label: 'Claim', render: (c) => (
      <button type="button" className="text-left" onClick={() => setOpen(c)}>
        <p className="text-brand-600 hover:underline">{c.number}</p>
        <p className="text-theme-xs font-normal text-gray-500">{c.employee_name} · {c.employee_code}{c.grade ? ` · ${c.grade}` : ''}</p>
      </button>
    ) },
    { key: 'card', label: 'Type', render: (c) => CARD_LABEL[c.card] ?? c.card },
    { key: 'total', label: 'Amount', align: 'right', render: (c) => money(c.total) },
    { key: 'result', label: 'Policy result', render: (c) => (c.result ? <ResultPill result={c.result} /> : '—') },
    { key: 'submitted_at', label: 'Submitted', render: (c) => fmtDate(c.submitted_at) },
    { key: 'waiting', label: 'Waiting with', render: (c) => {
      if (c.status === 'Returned') return <span className="text-gray-600">Employee (returned by {c.step_label})</span>;
      const at = waitingAt(c);
      if (!at) return <span className="text-gray-400">—</span>;
      const days = daysSince(c.last_action_at || c.submitted_at);
      return (
        <div>
          <p>{at === 'Payment' ? 'Payment (Accounts Level 1)' : c.step_label}</p>
          <p className="text-theme-xs font-normal text-gray-500">{c.waiting_with || 'Nobody assigned'}{days != null ? ` · ${days === 0 ? 'today' : `${days} day${days === 1 ? '' : 's'}`}` : ''}</p>
        </div>
      );
    } },
    { key: 'status', label: 'Status', render: (c) => (
      <div className="flex flex-col items-start gap-1">
        <StatusChip status={c.status} />
        {c.late && <span className="text-theme-xs text-warning-700">Late</span>}
      </div>
    ) },
  ];

  return (
    <ModulePage title="All Claims" description="Every submitted claim and the step it waits at." live>
      {error && <Alert variant="error">{error}</Alert>}
      <KpiStrip
        items={[
          { label: 'With Reporting Manager', value: String(count('Reporting Manager')), icon: 'outstanding', tone: 'warning' },
          { label: 'With HR / HR Head', value: String(count('HR') + count('HR Head')), icon: 'queries', tone: 'brand' },
          { label: 'With Accounts (L1 + L2)', value: String(count('Accounts Level 1') + count('Accounts Level 2')), icon: 'payments', tone: 'brand' },
          { label: 'Waiting for payment', value: String(count('Payment')), icon: 'auditLogs', tone: 'success' },
        ]}
      />
      <DataTable
        title="Claims"
        rows={rows}
        tabs={TABS}
        tabMatch={matchTab}
        searchPlaceholder="Search claim, employee or code"
        searchFields={['number', 'employee_name', 'employee_code', 'purpose']}
        columns={columns}
        compact
        empty={{ icon: 'documents', title: loading ? 'Loading…' : 'No claims submitted yet' }}
      />
      <Modal open={Boolean(open)} size="wide" title={open ? `${open.number} · ${open.employee_name}` : ''} subtitle={open ? CARD_LABEL[open.card] : ''} onClose={() => setOpen(null)}>
        {open && <ClaimDetail id={open.id} />}
      </Modal>
    </ModulePage>
  );
}
