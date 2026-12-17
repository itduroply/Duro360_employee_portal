import { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ModulePage, { KpiStrip, StatusChip } from '../../components/ModulePage/ModulePage.jsx';
import Panel from '../../components/ModulePage/Panel.jsx';
import EmptyState from '../../components/ModulePage/EmptyState.jsx';
import Alert from '../../components/common/Alert.jsx';
import Button from '../../components/common/Button.jsx';
import Modal from '../../components/common/Modal.jsx';
import Select from '../../components/common/Select.jsx';
import { expenseApi } from '../../api/expenseApi.js';
import { money, TYPES_BY_CARD } from '../../utils/expensePolicy.js';
import { TABLE, TABLE_HEAD, TH, TABLE_ROW, TD, TD_PRIMARY } from '../../components/common/tableStyles.js';
import { Pills, ResultPill, Skeleton, fmtDate, fmtDateTime, useLoad } from './expenseUi.jsx';
import { ClaimBody, claimTypeLabel } from './MyClaimsPage.jsx';
import { REVIEW_ROLES } from './useExpenseAccess.js';
import {
  ACCOUNT_HEADS, daysWaiting, downloadCsv, findDuplicates, monthLabel, monthOf, spendByHead, stageName, toPay,
} from './expenseInsights.js';

// Columns of the pipeline board, in route order.
const STAGES = [
  { key: 'Reporting Manager', label: 'Reporting Manager', match: (s) => s === 'Reporting Manager' || s.startsWith('MD') },
  { key: 'HR', label: 'HR / HR Head', match: (s) => s === 'HR' || s === 'HR Head' },
  { key: 'L1', label: 'Accounts Level 1', match: (s) => s === 'Accounts Level 1' },
  { key: 'L2', label: 'Accounts Level 2', match: (s) => s === 'Accounts Level 2' },
  { key: 'Pay', label: 'Payment', match: (s) => s === 'Payment' },
];
const LATE_DAYS = 3;
const typeLabel = (card, key) => ((TYPES_BY_CARD[card] ?? []).find((t) => t.key === key) ?? TYPES_BY_CARD.fuel.find((t) => t.key === key))?.label ?? key;

function Th({ children, right }) {
  return <th className={`${TH} ${right ? 'text-right' : ''}`}>{children}</th>;
}

function Pipeline({ claims, onOpen }) {
  const open = claims.filter((c) => c.status === 'Pending' || c.status === 'Passed');
  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
      {STAGES.map((st) => {
        const items = open.filter((c) => st.match(stageName(c))).sort((a, b) => daysWaiting(b) - daysWaiting(a));
        const amount = items.reduce((s, c) => s + (st.key === 'Pay' ? toPay(c) : c.total), 0);
        return (
          <section key={st.key} className="flex min-h-[220px] flex-col rounded-2xl border border-gray-200 bg-gray-50/70">
            <header className="flex items-center justify-between border-b border-gray-200 px-4 py-3">
              <div>
                <p className="text-theme-sm font-semibold text-gray-800">{st.label}</p>
                <p className="text-theme-xs text-gray-500">{money(amount)}</p>
              </div>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-theme-xs font-semibold text-gray-700 ring-1 ring-gray-200">{items.length}</span>
            </header>
            <ul className="flex flex-1 flex-col gap-2 p-2.5">
              {items.length === 0 && <li className="py-6 text-center text-theme-xs text-gray-400">Nothing here</li>}
              {items.slice(0, 12).map((c) => {
                const d = daysWaiting(c);
                return (
                  <li key={c.id}>
                    <button type="button" onClick={() => onOpen(c)}
                      className="w-full rounded-xl border border-gray-200 bg-white p-3 text-left shadow-theme-xs transition-all hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-theme-sm">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-theme-xs font-semibold text-brand-600">{c.number}</span>
                        <span className={`text-theme-xs font-medium ${d > LATE_DAYS ? 'text-error-600' : 'text-gray-400'}`}>{d === 0 ? 'today' : `${d}d`}</span>
                      </div>
                      <p className="mt-1 truncate text-theme-sm font-medium text-gray-800">{c.employeeName}</p>
                      <div className="mt-1.5 flex items-center justify-between gap-2">
                        {c.result ? <ResultPill result={c.result} /> : <span />}
                        <span className="text-theme-sm font-semibold tabular-nums text-gray-800">{money(st.key === 'Pay' ? toPay(c) : c.total)}</span>
                      </div>
                    </button>
                  </li>
                );
              })}
              {items.length > 12 && <li className="pt-1 text-center text-theme-xs text-gray-500">+ {items.length - 12} more</li>}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function PaymentFile({ claims, onOpen }) {
  const rows = claims.filter((c) => c.status === 'Passed');
  const approvedOn = (c) => c.steps.find((s) => s.role === 'ACCOUNTS_L2' && s.state === 'approved')?.at;
  const total = rows.reduce((s, c) => s + toPay(c), 0);
  const download = () => downloadCsv(`expense-payment-file-${new Date().toISOString().slice(0, 10)}.csv`, [
    { label: 'Employee code', value: (c) => c.employeeCode },
    { label: 'Employee name', value: (c) => c.employeeName },
    { label: 'Claim number', value: (c) => c.number },
    { label: 'Claim type', value: (c) => claimTypeLabel(c) },
    { label: 'Approved by Accounts Level 2 on', value: (c) => fmtDate(approvedOn(c)) },
    { label: 'Claim total (Rs)', value: (c) => c.total.toFixed(2) },
    { label: 'Paid by company (Rs)', value: (c) => (c.ticketPaid + c.hotelPaid).toFixed(2) },
    { label: 'To pay before advance (Rs)', value: (c) => toPay(c).toFixed(2) },
  ], rows);
  return (
    <Panel title="Payment file" subtitle={`${rows.length} claims approved by Accounts Level 2 · ${money(total)} to pay`}
      right={<Button size="sm" variant="secondary" disabled={!rows.length} onClick={download}>Download CSV</Button>} flush>
      {rows.length === 0 ? <EmptyState icon="payments" title="Nothing waits for payment" compact /> : (
        <div className="custom-scrollbar overflow-x-auto">
          <table className={TABLE}>
            <thead className={TABLE_HEAD}><tr><Th>Claim</Th><Th>Employee</Th><Th>Approved on</Th><Th right>Total</Th><Th right>Company paid</Th><Th right>To pay</Th></tr></thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id} className={`${TABLE_ROW} cursor-pointer`} onClick={() => onOpen(c)}>
                  <td className={`${TD} ${TD_PRIMARY} text-brand-600`}>{c.number}</td>
                  <td className={TD}>{c.employeeName}<span className="block text-theme-xs text-gray-400">{c.employeeCode}</span></td>
                  <td className={TD}>{fmtDate(approvedOn(c))}</td>
                  <td className={`${TD} text-right tabular-nums`}>{money(c.total)}</td>
                  <td className={`${TD} text-right tabular-nums`}>{money(c.ticketPaid + c.hotelPaid)}</td>
                  <td className={`${TD} text-right font-semibold tabular-nums text-gray-800`}>{money(toPay(c))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="border-t border-gray-100 px-5 py-3 text-theme-xs text-gray-500">Any open advance is adjusted when Accounts Level 1 marks the payment done, so the bank amount can be lower than &ldquo;To pay&rdquo;.</p>
    </Panel>
  );
}

function PaidList({ claims, months, onOpen }) {
  const [month, setMonth] = useState(months[0] ?? '');
  const rows = claims.filter((c) => c.status === 'Paid' && (!month || monthOf(c.paidAt) === month));
  const total = rows.reduce((s, c) => s + (c.netPayable || 0), 0);
  const download = () => downloadCsv(`expense-paid-${month || 'all'}.csv`, [
    { label: 'Claim number', value: (c) => c.number },
    { label: 'Employee code', value: (c) => c.employeeCode },
    { label: 'Employee name', value: (c) => c.employeeName },
    { label: 'Paid on', value: (c) => c.paymentDate || fmtDate(c.paidAt) },
    { label: 'Mode', value: (c) => c.paymentMode },
    { label: 'Reference', value: (c) => c.paymentRef },
    { label: 'Advance adjusted (Rs)', value: (c) => c.advanceApplied.toFixed(2) },
    { label: 'Net paid (Rs)', value: (c) => (c.netPayable || 0).toFixed(2) },
    { label: 'Paid by', value: (c) => c.paidByName },
  ], rows);
  return (
    <Panel title="Paid claims" subtitle={`${rows.length} claims · ${money(total)} paid`}
      right={(
        <>
          <Select value={month} onChange={(e) => setMonth(e.target.value)} className="h-9 py-1.5 text-theme-sm">
            <option value="">All months</option>
            {months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
          </Select>
          <Button size="sm" variant="secondary" disabled={!rows.length} onClick={download}>Download CSV</Button>
        </>
      )} flush>
      {rows.length === 0 ? <EmptyState icon="payments" title="No paid claims in this month" compact /> : (
        <div className="custom-scrollbar overflow-x-auto">
          <table className={TABLE}>
            <thead className={TABLE_HEAD}><tr><Th>Claim</Th><Th>Employee</Th><Th>Paid on</Th><Th>Mode · Ref</Th><Th right>Advance adj.</Th><Th right>Net paid</Th></tr></thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id} className={`${TABLE_ROW} cursor-pointer`} onClick={() => onOpen(c)}>
                  <td className={`${TD} ${TD_PRIMARY} text-brand-600`}>{c.number}</td>
                  <td className={TD}>{c.employeeName}<span className="block text-theme-xs text-gray-400">{c.employeeCode}</span></td>
                  <td className={TD}>{c.paymentDate ? fmtDate(c.paymentDate) : fmtDateTime(c.paidAt)}<span className="block text-theme-xs text-gray-400">{c.paidByName}</span></td>
                  <td className={TD}>{c.paymentMode || '—'}<span className="block text-theme-xs text-gray-400">{c.paymentRef}</span></td>
                  <td className={`${TD} text-right tabular-nums`}>{money(c.advanceApplied)}</td>
                  <td className={`${TD} text-right font-semibold tabular-nums text-gray-800`}>{money(c.netPayable)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

// Per employee, per account head, for one month of submitted claims (rejected left out).
function Register({ claims, months }) {
  const [month, setMonth] = useState(months[0] ?? '');
  const rows = useMemo(() => {
    const by = new Map();
    for (const c of claims) {
      if (c.status === 'Rejected' || monthOf(c.submittedAt) !== month) continue;
      const r = by.get(c.employeeCode) ?? { code: c.employeeCode, name: c.employeeName, grade: c.grade, claims: 0, heads: {}, total: 0, paid: 0 };
      r.claims += 1;
      r.total += c.total;
      if (c.status === 'Paid') r.paid += c.netPayable || 0;
      Object.entries(spendByHead(c)).forEach(([h, v]) => { r.heads[h] = (r.heads[h] || 0) + v; });
      by.set(c.employeeCode, r);
    }
    return [...by.values()].sort((a, b) => b.total - a.total);
  }, [claims, month]);
  const heads = ACCOUNT_HEADS.filter((h) => rows.some((r) => r.heads[h]));
  const download = () => downloadCsv(`expense-register-${month}.csv`, [
    { label: 'Employee code', value: (r) => r.code },
    { label: 'Employee name', value: (r) => r.name },
    { label: 'Grade', value: (r) => r.grade },
    { label: 'Claims', value: (r) => r.claims },
    ...heads.map((h) => ({ label: `${h} (Rs)`, value: (r) => (r.heads[h] || 0).toFixed(2) })),
    { label: 'Total (Rs)', value: (r) => r.total.toFixed(2) },
    { label: 'Paid (Rs)', value: (r) => r.paid.toFixed(2) },
  ], rows);
  return (
    <Panel title="Monthly register" subtitle="By employee and account head. Daily allowance is under Travelling."
      right={(
        <>
          <Select value={month} onChange={(e) => setMonth(e.target.value)} className="h-9 py-1.5 text-theme-sm">
            {months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
          </Select>
          <Button size="sm" variant="secondary" disabled={!rows.length} onClick={download}>Download CSV</Button>
        </>
      )} flush>
      {rows.length === 0 ? <EmptyState icon="documents" title="No claims in this month" compact /> : (
        <div className="custom-scrollbar overflow-x-auto">
          <table className={TABLE}>
            <thead className={TABLE_HEAD}><tr><Th>Employee</Th><Th right>Claims</Th>{heads.map((h) => <Th key={h} right>{h}</Th>)}<Th right>Total</Th><Th right>Paid</Th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.code} className={TABLE_ROW}>
                  <td className={`${TD} ${TD_PRIMARY}`}>{r.name}<span className="block text-theme-xs font-normal text-gray-400">{r.code} · {r.grade}</span></td>
                  <td className={`${TD} text-right tabular-nums`}>{r.claims}</td>
                  {heads.map((h) => <td key={h} className={`${TD} text-right tabular-nums`}>{r.heads[h] ? money(r.heads[h]) : '—'}</td>)}
                  <td className={`${TD} text-right font-semibold tabular-nums text-gray-800`}>{money(r.total)}</td>
                  <td className={`${TD} text-right tabular-nums`}>{money(r.paid)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

function Duplicates({ claims, onOpen }) {
  const groups = useMemo(() => findDuplicates(claims), [claims]);
  if (!groups.length) {
    return <Panel title="Possible duplicates"><EmptyState icon="auditLogs" title="No possible duplicates found" hint="Checked: same employee, expense type, date and amount, and the same bill file used twice." compact /></Panel>;
  }
  return (
    <Panel title="Possible duplicates" subtitle={`${groups.length} groups to look at. Rejected claims are left out.`} flush>
      <ul className="divide-y divide-gray-100">
        {groups.map((g) => (
          <li key={g.key} className="px-5 py-4">
            <p className="text-theme-sm font-semibold text-gray-800">{g.items[0].claim.employeeName} <span className="font-normal text-gray-500">· {g.reason}</span></p>
            <div className="mt-2 flex flex-wrap gap-2">
              {g.items.map(({ claim, line }) => (
                <button key={`${claim.id}-${line.seq}`} type="button" onClick={() => onOpen(claim)}
                  className="rounded-xl border border-warning-200 bg-warning-50/60 px-3 py-2 text-left text-theme-xs hover:border-warning-300">
                  <span className="block font-semibold text-gray-800">{claim.number} · line {line.seq}</span>
                  <span className="block text-gray-600">{typeLabel(claim.card, line.expense_type)} · {fmtDate(line.line_date)} · {money(line.amount)}</span>
                  <span className="block text-gray-400"><StatusChip status={claim.status} /></span>
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export default function ReviewDeskPage() {
  const navigate = useNavigate();
  const load = useCallback(async () => {
    const profile = await expenseApi.getProfile();
    const allowed = profile.isAdmin || profile.roles.some((r) => REVIEW_ROLES.includes(r));
    return { allowed, claims: allowed ? await expenseApi.reviewClaims() : [] };
  }, []);
  const { data, loading, error } = useLoad(load, true, { live: true });
  const [tab, setTab] = useState('pipeline');
  const [open, setOpen] = useState(null);
  const claims = data?.claims ?? [];
  const months = useMemo(() => [...new Set(claims.map((c) => monthOf(c.submittedAt)).concat(claims.map((c) => monthOf(c.paidAt))).filter(Boolean))].sort().reverse(), [claims]);
  const dupCount = useMemo(() => findDuplicates(claims).length, [claims]);
  const at = (name) => claims.filter((c) => (c.status === 'Pending' || c.status === 'Passed') && STAGES.find((s) => s.key === name).match(stageName(c))).length;
  const overdue = claims.filter((c) => (c.status === 'Pending' || c.status === 'Passed') && daysWaiting(c) > LATE_DAYS).length;

  const tabs = [
    { key: 'pipeline', label: 'Pipeline' },
    { key: 'payfile', label: 'Payment file', count: at('Pay') },
    { key: 'paid', label: 'Paid' },
    { key: 'register', label: 'Monthly register' },
    { key: 'dups', label: 'Possible duplicates', count: dupCount },
  ];

  return (
    <ModulePage title="Review Desk" description="Where every claim is, what to pay, and what to look at twice." live
      actions={[{ label: 'Open Approvals', variant: 'primary', onClick: () => navigate('../approvals', { relative: 'path' }) }]}>
      {error && <Alert variant="error">{error}</Alert>}
      {loading && <Skeleton rows={6} />}
      {data && !data.allowed && <Alert variant="warning">The Review Desk is for the HR, HR Head and Accounts teams. Ask the Super Admin to add you to a team in Approval Teams.</Alert>}
      {data?.allowed && (
        <>
          <KpiStrip
            items={[
              { label: 'With HR / HR Head', value: String(at('HR')), icon: 'queries', tone: 'brand' },
              { label: 'With Accounts L1 + L2', value: String(at('L1') + at('L2')), icon: 'outstanding', tone: 'warning' },
              { label: 'Waiting for payment', value: String(at('Pay')), icon: 'payments', tone: 'success' },
              { label: `Waiting over ${LATE_DAYS} days`, value: String(overdue), icon: 'auditLogs', tone: 'error' },
            ]}
          />
          <Pills tabs={tabs} value={tab} onChange={setTab} />
          {tab === 'pipeline' && <Pipeline claims={claims} onOpen={setOpen} />}
          {tab === 'payfile' && <PaymentFile claims={claims} onOpen={setOpen} />}
          {tab === 'paid' && <PaidList claims={claims} months={months} onOpen={setOpen} />}
          {tab === 'register' && <Register claims={claims} months={months} />}
          {tab === 'dups' && <Duplicates claims={claims} onOpen={setOpen} />}
        </>
      )}
      <Modal open={Boolean(open)} size="wide" title={open ? `${open.number} · ${open.employeeName}` : ''} subtitle={open ? `${claimTypeLabel(open)} · ${stageName(open)}` : ''} onClose={() => setOpen(null)}>
        {open && (
          <div className="flex flex-col gap-5">
            <div className="flex flex-wrap items-center gap-2"><StatusChip status={open.status} />{open.result && <ResultPill result={open.result} />}{open.cycle > 1 && <span className="text-theme-xs text-gray-500">Cycle {open.cycle}</span>}</div>
            <ClaimBody claim={open} />
          </div>
        )}
      </Modal>
    </ModulePage>
  );
}
