import { useCallback, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import ModulePage, { KpiStrip, StatusChip } from '../../components/ModulePage/ModulePage.jsx';
import EmptyState from '../../components/ModulePage/EmptyState.jsx';
import Alert from '../../components/common/Alert.jsx';
import Button from '../../components/common/Button.jsx';
import Modal from '../../components/common/Modal.jsx';
import { expenseApi } from '../../api/expenseApi.js';
import { money, typesFor, lineAmount, dailyAllowance } from '../../utils/expensePolicy.js';
import { TABLE_WRAPPER, TABLE, TABLE_HEAD, TH, TABLE_ROW, TD, TD_PRIMARY } from '../../components/common/tableStyles.js';
import { ApprovalStepper, Fact, ResultPill, SectionTitle, Skeleton, fmtDate, fmtDateTime, useLoad } from './expenseUi.jsx';

export const CARD_LABEL = { outstation: 'Outstation Travel', local: 'Local Conveyance', other: 'Other Expenses' };
// Claim type with the sub-type: a monthly fuel claim is Local Conveyance · Monthly fuel.
export const claimTypeLabel = (c) => (c?.kind === 'fuel' ? 'Local Conveyance · Monthly fuel' : CARD_LABEL[c?.card] ?? '');
const monthName = (ym) => (ym ? new Date(`${ym}-01T00:00:00Z`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }) : '—');
const FILTERS = [
  { key: 'all', label: 'All', match: () => true },
  { key: 'Draft', label: 'Drafts', match: (c) => c.status === 'Draft' },
  { key: 'Pending', label: 'Pending', match: (c) => c.status === 'Pending' },
  { key: 'Returned', label: 'Returned', match: (c) => c.status === 'Returned' },
  { key: 'Passed', label: 'Approved / Paid', match: (c) => c.status === 'Passed' || c.status === 'Paid' },
  { key: 'Rejected', label: 'Rejected', match: (c) => c.status === 'Rejected' },
];

// What the person should know first: where the claim is, or what to fix.
function StatusBanner({ claim }) {
  const waiting = claim.steps?.find((s) => s.state === 'pending');
  const returned = [...(claim.steps || [])].reverse().find((s) => s.state === 'returned');
  const rejected = claim.steps?.find((s) => s.state === 'rejected');
  if (claim.status === 'Returned' && returned) {
    return (
      <Alert variant="warning">
        <p className="font-semibold text-gray-800">Returned by {returned.by || returned.label}</p>
        <p className="mt-1">&ldquo;{returned.comment}&rdquo;</p>
        <p className="mt-1 text-theme-xs text-gray-500">Correct the claim and resubmit it. {['HR', 'HR_HEAD', 'ACCOUNTS', 'ACCOUNTS_L1', 'ACCOUNTS_L2', 'FINANCE'].includes(returned.role) ? 'It comes straight back to the same reviewer if the amount does not go up.' : 'It starts again with your Reporting Manager.'}</p>
      </Alert>
    );
  }
  if (claim.status === 'Rejected') {
    return <Alert variant="error"><p className="font-semibold text-gray-800">Rejected{rejected?.by ? ` by ${rejected.by}` : ''}</p>{rejected?.comment && <p className="mt-1">&ldquo;{rejected.comment}&rdquo;</p>}</Alert>;
  }
  if (claim.status === 'Pending' && waiting) {
    return <Alert variant="info">Waiting with <span className="font-semibold">{waiting.label}</span>.</Alert>;
  }
  if (claim.status === 'Passed') return <Alert variant="success">Approved by Accounts. Payment is in process with Accounts Level 1.</Alert>;
  if (claim.status === 'Paid') {
    return (
      <Alert variant="success">
        <p className="font-semibold text-gray-800">Paid {money(claim.netPayable)}{claim.paymentMode ? ` by ${claim.paymentMode}` : ''} · Ref {claim.paymentRef}</p>
        <p className="mt-1 text-theme-xs text-gray-600">{claim.paymentDate ? fmtDate(claim.paymentDate) : fmtDateTime(claim.paidAt)}{claim.advanceApplied > 0 ? ` · Advance adjusted ${money(claim.advanceApplied)}` : ''}</p>
      </Alert>
    );
  }
  return null;
}

export function ClaimBody({ claim }) {
  const grade = claim.grade;
  const types = typesFor(claim);
  const fuel = claim.kind === 'fuel';
  const da = dailyAllowance(claim, grade);
  return (
    <div className="flex flex-col gap-6">
      {claim.steps?.length > 0 && (
        <div>
          <SectionTitle>Approval route</SectionTitle>
          <ApprovalStepper steps={claim.steps} stage={claim.stage} status={claim.status} />
        </div>
      )}
      <div className="grid gap-4 rounded-2xl bg-gray-50 p-4 sm:grid-cols-3">
        <Fact label="Claim type">{claimTypeLabel(claim)}</Fact>
        {claim.employeeName && <Fact label="Employee">{claim.employeeName} · {grade}</Fact>}
        {claim.card === 'outstation' ? (
          <>
            <Fact label="Trip">{claim.fromCity} to {claim.toCity}</Fact>
            <Fact label="Dates">{fmtDate(claim.departDate)} – {fmtDate(claim.returnDate)}</Fact>
            <Fact label="Travel">{claim.mode === 'train' ? `Train, ${claim.trainClass}` : claim.mode}</Fact>
          </>
        ) : fuel ? (
          <>
            <Fact label="Month">{monthName(claim.month)}</Fact>
            <Fact label="Vehicle">{claim.vehicleType === '4W' ? 'Four-wheeler' : 'Two-wheeler'}{claim.fuelContext?.vehicle?.regNo ? ` · ${claim.fuelContext.vehicle.regNo}` : ''}</Fact>
            <Fact label="Petrol rate">{claim.petrolRate?.rate ? `Rs ${Number(claim.petrolRate.rate).toFixed(2)} a litre · ${claim.petrolRate.label}` : '—'}</Fact>
          </>
        ) : (
          <Fact label="Claim date">{fmtDate(claim.claimDate)}</Fact>
        )}
        <Fact label="Purpose" className="sm:col-span-3">{claim.purpose}</Fact>
      </div>

      <div>
        <SectionTitle>Expense lines</SectionTitle>
        <div className="overflow-x-auto rounded-2xl border border-gray-200">
          <table className="w-full text-theme-sm">
            <thead className="bg-gray-50 text-left text-theme-xs uppercase tracking-wide text-gray-500">
              <tr><th className="px-4 py-2.5">Expense</th><th className="px-4 py-2.5">Date</th><th className="px-4 py-2.5">Bill</th><th className="px-4 py-2.5 text-right">Amount</th></tr>
            </thead>
            <tbody>
              {(claim.lines || []).map((l, i) => (
                <tr key={i} className="border-t border-gray-100">
                  <td className="px-4 py-2.5">{types.find((t) => t.key === l.type)?.label ?? l.type}{l.particulars ? <span className="block text-theme-xs text-gray-400">{l.particulars}</span> : null}</td>
                  <td className="whitespace-nowrap px-4 py-2.5">{fmtDate(l.date)}</td>
                  <td className="px-4 py-2.5">{l.billName || '—'}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{money(lineAmount(l, grade))}</td>
                </tr>
              ))}
              {da > 0 && (
                <tr className="border-t border-gray-100"><td className="px-4 py-2.5">Daily allowance (calculated)</td><td className="px-4 py-2.5">—</td><td className="px-4 py-2.5">—</td><td className="px-4 py-2.5 text-right tabular-nums">{money(da)}</td></tr>
              )}
              <tr className="border-t border-gray-200 bg-gray-50 font-semibold">
                <td className="px-4 py-3" colSpan={3}>Claim total</td><td className="px-4 py-3 text-right tabular-nums text-brand-600">{money(claim.total)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {claim.late && <Alert variant="warning">Submitted after the 72-hour window. Flagged Late.</Alert>}
    </div>
  );
}

export default function MyClaimsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const fetchClaims = useCallback(() => expenseApi.listClaims(), []);
  const { data: claims = [], loading, error, reload } = useLoad(fetchClaims, true, { live: true });
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState(null);
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);
  const notice = location.state?.notice;
  const list = claims ?? [];

  const shown = useMemo(() => {
    const f = FILTERS.find((x) => x.key === filter);
    const q = search.trim().toLowerCase();
    return list.filter((c) => f.match(c) && (!q || `${c.number || ''} ${CARD_LABEL[c.card]} ${c.purpose}`.toLowerCase().includes(q)));
  }, [list, filter, search]);
  const open = list.find((c) => c.id === openId) ?? null;
  const count = (key) => list.filter(FILTERS.find((f) => f.key === key).match).length;
  const pendingAmount = list.filter((c) => c.status === 'Pending').reduce((s, c) => s + (c.total || 0), 0);
  const paidAmount = list.filter((c) => c.status === 'Paid').reduce((s, c) => s + (c.netPayable || 0), 0);

  const removeDraft = async (id) => {
    setBusy(true);
    try {
      await expenseApi.deleteDraft(id);
      setOpenId(null);
      await reload();
    } catch (e) {
      setActionError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModulePage
      title="My Claims"
      description="Claims you have filed, and where each one is."
      live
      actions={[{ label: '+ New Claim', variant: 'primary', onClick: () => navigate('../new', { relative: 'path' }) }]}
    >
      {notice && <Alert variant="success">{notice}</Alert>}
      {(error || actionError) && <Alert variant="error">{error || actionError}</Alert>}
      <KpiStrip
        items={[
          { label: 'Drafts', value: String(count('Draft')), icon: 'documents', tone: 'brand' },
          { label: 'With approvers', value: String(count('Pending')), icon: 'outstanding', tone: 'warning' },
          { label: 'Amount pending (₹)', value: Math.round(pendingAmount).toLocaleString('en-IN'), icon: 'payments', tone: 'error' },
          { label: 'Paid to you (₹)', value: Math.round(paidAmount).toLocaleString('en-IN'), icon: 'auditLogs', tone: 'success' },
        ]}
      />
      {count('Returned') > 0 && (
        <Alert variant="warning">
          <span className="font-semibold text-gray-800">{count('Returned')} claim{count('Returned') === 1 ? ' needs' : 's need'} your correction.</span>{' '}
          <button type="button" className="font-semibold text-brand-600 underline" onClick={() => setFilter('Returned')}>Show them</button>
        </Alert>
      )}
      <div className={TABLE_WRAPPER}>
        <div className="flex flex-col gap-3 px-5 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {FILTERS.map((f) => (
              <button key={f.key} type="button" onClick={() => setFilter(f.key)}
                className={`rounded-full px-3.5 py-1.5 text-theme-sm font-medium transition-all ${filter === f.key ? 'bg-brand-500 text-white shadow-theme-xs' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
                {f.label}
                <span className={`ml-1.5 text-theme-xs ${filter === f.key ? 'text-white/80' : 'text-gray-400'}`}>{count(f.key)}</span>
              </button>
            ))}
          </div>
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Claim number, type or purpose" aria-label="Search claims"
            className="h-10 w-full rounded-full border border-gray-200 bg-gray-50 px-4 text-theme-sm focus:border-brand-300 focus:bg-white focus:outline-none lg:w-80" />
        </div>
        {loading ? <Skeleton /> : (<>
          <ul className="divide-y divide-gray-100 border-t border-gray-100 md:hidden">
            {shown.length === 0 && <li><EmptyState icon="documents" title={list.length ? 'No claim matches' : 'No claims yet'} hint={list.length ? 'Try another status or search.' : 'Use New Claim to raise your first one.'} /></li>}
            {shown.map((c) => (
              <li key={c.id} className="cursor-pointer px-4 py-3.5 active:bg-gray-50" onClick={() => setOpenId(c.id)}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-theme-sm font-semibold text-brand-600">{c.number || 'Draft'}</p>
                    <p className="text-theme-xs text-gray-500">{claimTypeLabel(c)} · {fmtDate(c.submittedAt || c.createdAt)}</p>
                  </div>
                  <p className="shrink-0 text-theme-sm font-semibold tabular-nums text-gray-800">{money(c.total)}</p>
                </div>
                <p className="mt-1 truncate text-theme-sm text-gray-600">{c.purpose || '—'}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2"><StatusChip status={c.status} />{c.result && <ResultPill result={c.result} />}{c.late && <span className="text-theme-xs text-warning-700">Late</span>}</div>
              </li>
            ))}
          </ul>
          <div className="custom-scrollbar hidden overflow-x-auto md:block">
            <table className={TABLE}>
              <thead className={TABLE_HEAD}>
                <tr>
                  <th className={TH}>Claim No.</th><th className={TH}>Type</th><th className={TH}>Purpose</th><th className={TH}>Date</th>
                  <th className={`${TH} text-right`}>Amount</th><th className={TH}>Policy result</th><th className={TH}>Status</th>
                </tr>
              </thead>
              <tbody>
                {shown.length === 0 && (
                  <tr><td colSpan={7} className="p-0"><EmptyState icon="documents" title={list.length ? 'No claim matches' : 'No claims yet'} hint={list.length ? 'Try another status or search.' : 'Use New Claim to raise your first one.'} /></td></tr>
                )}
                {shown.map((c) => (
                  <tr key={c.id} className={`${TABLE_ROW} cursor-pointer`} onClick={() => setOpenId(c.id)}>
                    <td className={`${TD} ${TD_PRIMARY} whitespace-nowrap text-brand-600`}>{c.number || 'Draft'}</td>
                    <td className={TD}>{claimTypeLabel(c)}</td>
                    <td className={TD}><span className="block max-w-[260px] truncate" title={c.purpose}>{c.purpose || '—'}</span></td>
                    <td className={`${TD} whitespace-nowrap`}>{fmtDate(c.submittedAt || c.createdAt)}</td>
                    <td className={`${TD} whitespace-nowrap text-right font-semibold tabular-nums text-gray-800`}>{money(c.total)}</td>
                    <td className={TD}>{c.result ? <ResultPill result={c.result} /> : '—'}</td>
                    <td className={TD}><StatusChip status={c.status} />{c.late && <span className="ml-1.5 text-theme-xs text-warning-700">Late</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>)}
      </div>

      <Modal open={Boolean(open)} size="xl" title={open ? open.number || 'Draft claim' : ''} subtitle={open ? claimTypeLabel(open) : ''} onClose={() => setOpenId(null)}
        footer={open && (open.status === 'Draft' || open.status === 'Returned') ? (
          <div className="flex justify-end gap-2">
            {open.status === 'Draft' && <Button variant="secondary" isLoading={busy} onClick={() => removeDraft(open.id)}>Delete draft</Button>}
            <Button onClick={() => navigate(`../new?draft=${open.id}`, { relative: 'path' })}>{open.status === 'Returned' ? 'Correct and resubmit' : 'Continue editing'}</Button>
          </div>
        ) : null}>
        {open && (
          <div className="flex flex-col gap-5">
            <div className="flex items-center gap-2"><StatusChip status={open.status} />{open.result && <ResultPill result={open.result} />}{open.cycle > 1 && <span className="text-theme-xs text-gray-500">Cycle {open.cycle}</span>}</div>
            <StatusBanner claim={open} />
            <ClaimBody claim={open} />
          </div>
        )}
      </Modal>
    </ModulePage>
  );
}
