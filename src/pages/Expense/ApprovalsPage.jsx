import { useCallback, useEffect, useMemo, useState } from 'react';
import ModulePage, { KpiStrip, StatusChip } from '../../components/ModulePage/ModulePage.jsx';
import EmptyState from '../../components/ModulePage/EmptyState.jsx';
import Alert from '../../components/common/Alert.jsx';
import Button from '../../components/common/Button.jsx';
import Modal from '../../components/common/Modal.jsx';
import { expenseApi } from '../../api/expenseApi.js';
import Select from '../../components/common/Select.jsx';
import { evaluateClaim, money, typesFor, lineAmount, dailyAllowance, PAYMENT_MODES, todayIso } from '../../utils/expensePolicy.js';
import { TABLE_WRAPPER, TABLE, TABLE_HEAD, TH, TABLE_ROW, TD, TD_PRIMARY } from '../../components/common/tableStyles.js';
import { ApprovalTimeline, Fact, Field, Input, IssueList, ResultPill, SectionTitle, Skeleton, TextArea, fmtDate, fmtDateTime, useLoad } from './expenseUi.jsx';
import { ClaimBody, CARD_LABEL } from './MyClaimsPage.jsx';

// Checklists from BRD rule R-42 (claims) and section 6.11 (advances).
const HR_POINTS = [
  'The employee, grade and manager are correct.',
  'The purpose and dates are genuine business use.',
  'Entitlements for the grade and city are followed.',
  'Manager approvals and any travel request are in order.',
  'Bills and documents are complete.',
];
const FINANCE_POINTS = [
  'Bills match the amounts.',
  'GST numbers and invoice details are valid.',
  'Policy limits, grade and city category are applied correctly.',
  'Advance and company-paid amounts are correct.',
  'No duplicate claim.',
];
const ADVANCE_POINTS = [
  'The purpose is clear and linked to an approved event, meeting or trip.',
  'The amount is reasonable.',
  'Earlier advances are settled or the balance is acceptable.',
];

const TABS = [
  { key: 'decide', label: 'To decide' },
  { key: 'pay', label: 'Ready to pay' },
  { key: 'done', label: 'Done by me' },
];
const ACTION_WORD = { approved: 'Approved', returned: 'Returned', rejected: 'Rejected' };
const daysSince = (iso) => Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86400000));
const KIND_LABEL = { claim: 'Claim', advance: 'Advance', travel: 'Travel request' };

function checklistFor(item) {
  if (item.kind === 'claim' && (item.step_role === 'HR' || item.step_role === 'HR_HEAD')) return { title: 'HR review checklist', points: HR_POINTS, lines: true };
  if (item.kind === 'claim' && ['ACCOUNTS', 'ACCOUNTS_L1', 'FINANCE'].includes(item.step_role)) return { title: 'Accounts Level 1 check', points: FINANCE_POINTS, lines: true };
  if (item.kind === 'advance' && item.step_role === 'FINANCE') return { title: 'In-depth check', points: ADVANCE_POINTS, lines: false };
  return null;
}

function Tick({ checked, onChange, children }) {
  return (
    <label className={`flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 text-theme-sm transition-colors ${checked ? 'border-success-200 bg-success-50/60 text-gray-800' : 'border-gray-200 bg-white text-gray-600 hover:border-brand-300'}`}>
      <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-brand-500" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{children}</span>
    </label>
  );
}

function ReviewModal({ item, onClose, onDone }) {
  const fetchOne = useCallback(async () => {
    const record = await expenseApi.getForReview(item.kind, item.id);
    const tr = record?.linkedTr ? await expenseApi.getForReview('travel', record.linkedTr).catch(() => null) : null;
    return { record, travel: tr ? [tr] : [] };
  }, [item.kind, item.id]);
  const { data, loading, error: loadError } = useLoad(fetchOne);
  const [points, setPoints] = useState([]);
  const [lineTicks, setLineTicks] = useState([]);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [payment, setPayment] = useState({ reference: '', mode: 'NEFT', date: todayIso(), note: '' });
  const setPay = (k) => (e) => setPayment((p) => ({ ...p, [k]: e.target.value }));
  const payReady = item.kind !== 'claim' || (payment.reference.trim() && payment.mode && payment.date);

  const checklist = checklistFor(item);
  const record = data?.record;
  const nLines = record?.kind === 'claim' ? record.lines?.length ?? 0 : 0;
  const ready = !checklist || (points.filter(Boolean).length === checklist.points.length && (!checklist.lines || lineTicks.filter(Boolean).length >= nLines));
  const issues = useMemo(() => (record?.kind === 'claim' ? evaluateClaim(record, { grade: record.grade, travelRequests: data.travel }).issues : []), [record, data]);

  useEffect(() => { setPoints([]); setLineTicks([]); setComment(''); setError(''); }, [item.id]);

  const run = async (name, fn) => {
    setBusy(name);
    setError('');
    try {
      await fn();
      onDone(name);
    } catch (e) {
      setError(e.message);
      setBusy('');
    }
  };
  const decide = (action) => run(action, () => expenseApi.decide(item.kind, item.id, action, comment, { points, lines: lineTicks.filter(Boolean).length }));
  const pay = () => run('pay', () => expenseApi.pay(item.kind, item.id, item.kind === 'claim' ? { ...payment, reference: payment.reference.trim() } : {}));
  const l1Step = record?.steps?.find((s) => s.role === 'ACCOUNTS_L1' && s.kind === 'approve' && s.state === 'approved');
  const needsComment = !comment.trim();

  return (
    <Modal
      open
      size="wide"
      title={`${item.number} · ${item.employee_name}`}
      subtitle={`${KIND_LABEL[item.kind]} · ${item.step_label}`}
      onClose={onClose}
      locked={Boolean(busy)}
    >
      {loading && <Skeleton rows={4} />}
      {(loadError || error) && <Alert variant="error" className="mb-4">{error || loadError}</Alert>}
      {record && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="flex min-w-0 flex-col gap-6">
            <div className="flex flex-wrap items-center gap-2">
              <StatusChip status={record.status} />
              {record.result && <ResultPill result={record.result} />}
              {record.late && <span className="rounded-full bg-warning-50 px-2.5 py-0.5 text-theme-xs font-medium text-warning-700">Late</span>}
              {record.cycle > 1 && <span className="text-theme-xs text-gray-500">Cycle {record.cycle}</span>}
            </div>

            {record.kind === 'claim' && (
              <>
                {issues.length > 0 && <div><SectionTitle>Policy flags</SectionTitle><IssueList issues={issues.filter((i) => i.level !== 'block')} /></div>}
                <ClaimBody claim={record} />
              </>
            )}
            {record.kind === 'advance' && (
              <>
                <div className="grid gap-4 rounded-2xl bg-gray-50 p-4 sm:grid-cols-3">
                  <Fact label="Amount">{money(record.amount)}</Fact>
                  <Fact label="Requested">{fmtDate(record.requestedAt)}</Fact>
                  <Fact label="Employee">{record.employeeName} · {item.grade}</Fact>
                  <Fact label="Purpose" className="sm:col-span-3">{record.purpose}</Fact>
                </div>
                <div><SectionTitle>Approval route</SectionTitle><ApprovalTimeline steps={record.steps} stage={record.stage} status={record.status} /></div>
              </>
            )}
            {record.kind === 'travel' && (
              <>
                <div className="grid gap-4 rounded-2xl bg-gray-50 p-4 sm:grid-cols-3">
                  <Fact label="Trip">{record.fromCity} to {record.toCity}</Fact>
                  <Fact label="Dates">{fmtDate(record.startDate)} – {fmtDate(record.endDate)}</Fact>
                  <Fact label="Mode">{record.mode}</Fact>
                  <Fact label="Needs approval for" className="sm:col-span-3">{Object.entries(record.needs).filter(([, v]) => v).map(([k]) => ({ car: 'Hired car', air: 'Air travel', train: 'Higher train class', own: 'Own vehicle', stay: 'Accommodation' }[k] || k)).join(', ') || 'Nothing special'}</Fact>
                  <Fact label="Purpose" className="sm:col-span-3">{record.purpose}</Fact>
                </div>
                <div><SectionTitle>Approval route</SectionTitle><ApprovalTimeline steps={record.steps} stage={record.stage} status={record.status} /></div>
              </>
            )}
          </div>

          <aside className="flex flex-col gap-4 lg:sticky lg:top-0 lg:self-start">
            <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-theme-sm">
              <p className="text-theme-xs font-semibold uppercase tracking-wider text-gray-400">{item.todo === 'pay' ? 'Payment' : 'Your decision'}</p>
              <p className="mt-1 text-title-sm font-semibold tabular-nums text-brand-600">{item.amount != null ? money(item.amount) : '—'}</p>
              <p className="text-theme-xs text-gray-500">{item.step_label}</p>
            </div>

            {item.todo === 'pay' && item.kind === 'claim' ? (
              <>
                <div className="rounded-2xl bg-gray-50 p-4 text-theme-sm">
                  <div className="flex justify-between"><span className="text-gray-500">Claim total</span><span className="tabular-nums">{money(record.total)}</span></div>
                  {record.ticketPaid + record.hotelPaid > 0 && <div className="mt-1 flex justify-between"><span className="text-gray-500">Paid by the company</span><span className="tabular-nums">− {money(record.ticketPaid + record.hotelPaid)}</span></div>}
                  <div className="mt-2 flex justify-between border-t border-gray-200 pt-2 font-semibold"><span>To pay</span><span className="tabular-nums text-brand-600">{money(record.total - record.ticketPaid - record.hotelPaid)}</span></div>
                  <p className="mt-2 text-theme-xs text-gray-500">Any open advance of the employee is adjusted when you mark the payment done.</p>
                </div>
                <Field label="Payment reference (UTR / cheque no.)">
                  <Input value={payment.reference} onChange={setPay('reference')} placeholder="e.g. UTIB0000123456" maxLength={40} />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Mode">
                    <Select value={payment.mode} onChange={setPay('mode')}>{PAYMENT_MODES.map((m) => <option key={m} value={m}>{m}</option>)}</Select>
                  </Field>
                  <Field label="Paid on">
                    <Input type="date" value={payment.date} max={todayIso()} onChange={setPay('date')} />
                  </Field>
                </div>
                <Field label="Note (optional)">
                  <TextArea rows={2} value={payment.note} onChange={setPay('note')} placeholder="Bank, batch or any remark" />
                </Field>
                <Button isLoading={busy === 'pay'} disabled={Boolean(busy) || !payReady} onClick={pay}>Payment done</Button>
                <p className="text-theme-xs text-gray-500">This closes the claim as Paid and tells the employee.</p>
              </>
            ) : item.todo === 'pay' ? (
              <>
                <p className="text-theme-sm text-gray-600">Issue the approved advance to the employee.</p>
                <Button isLoading={busy === 'pay'} disabled={Boolean(busy)} onClick={pay}>Issue advance</Button>
              </>
            ) : (
              <>
                {item.step_role === 'ACCOUNTS_L2' && l1Step && (
                  <div className="rounded-2xl border border-success-200 bg-success-50/60 p-4 text-theme-sm text-gray-700">
                    <p className="font-semibold text-gray-800">Checked by Accounts Level 1</p>
                    <p className="mt-0.5 text-theme-xs text-gray-500">{l1Step.by} · {fmtDateTime(l1Step.at)}</p>
                    {l1Step.comment && <p className="mt-2">&ldquo;{l1Step.comment}&rdquo;</p>}
                    <p className="mt-2 text-theme-xs text-gray-500">Your step is approval. After you approve, Accounts Level 1 makes the payment.</p>
                  </div>
                )}
                {checklist && (
                  <div className="flex flex-col gap-2">
                    <SectionTitle>{checklist.title}</SectionTitle>
                    {checklist.points.map((p, i) => <Tick key={p} checked={Boolean(points[i])} onChange={(v) => setPoints((x) => { const n = [...x]; n[i] = v; return n; })}>{p}</Tick>)}
                    {checklist.lines && nLines > 0 && (
                      <>
                        <p className="mt-2 text-theme-xs font-semibold uppercase tracking-wider text-gray-400">Expense lines ({lineTicks.filter(Boolean).length} of {nLines})</p>
                        {record.lines.map((l, i) => (
                          <Tick key={i} checked={Boolean(lineTicks[i])} onChange={(v) => setLineTicks((x) => { const n = [...x]; n[i] = v; return n; })}>
                            {typesFor(record).find((t) => t.key === l.type)?.label ?? l.type} · {money(lineAmount(l, record.grade))}
                          </Tick>
                        ))}
                      </>
                    )}
                    {record.kind === 'claim' && dailyAllowance(record, record.grade) > 0 && <p className="text-theme-xs text-gray-500">Daily allowance of {money(dailyAllowance(record, record.grade))} is calculated by the system.</p>}
                  </div>
                )}
                <div>
                  <span className="mb-1.5 block text-sm font-medium text-gray-700">Comment <span className="font-normal text-gray-400">(required to return or reject)</span></span>
                  <TextArea rows={3} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="What should the employee know?" />
                </div>
                <div className="flex flex-col gap-2">
                  <Button isLoading={busy === 'approve'} disabled={Boolean(busy) || !ready} onClick={() => decide('approve')}>
                    {item.kind === 'claim' && item.step_role === 'ACCOUNTS_L2' ? 'Approve for payment' : 'Approve'}
                  </Button>
                  {!ready && <p className="text-theme-xs text-gray-500">Tick every point{checklist?.lines ? ' and every line' : ''} to approve.</p>}
                  <div className="grid grid-cols-2 gap-2">
                    {item.kind !== 'travel' && <Button variant="secondary" isLoading={busy === 'return'} disabled={Boolean(busy) || needsComment} onClick={() => decide('return')}>Return</Button>}
                    <Button variant="danger" className={item.kind === 'travel' ? 'col-span-2' : ''} isLoading={busy === 'reject'} disabled={Boolean(busy) || needsComment} onClick={() => decide('reject')}>Reject</Button>
                  </div>
                </div>
              </>
            )}
          </aside>
        </div>
      )}
    </Modal>
  );
}

// What I have already acted on: the claim, my step, what I did and when.
function DoneList({ rows, loading, error }) {
  if (loading) return <Skeleton />;
  if (error) return <div className="px-5 pb-5"><Alert variant="error">{error}</Alert></div>;
  if (!rows.length) return <div className="border-t border-gray-100"><EmptyState icon="auditLogs" title="Nothing yet" hint="Claims you approve, return, reject or pay show here." /></div>;
  return (
    <div className="custom-scrollbar overflow-x-auto border-t border-gray-100">
      <table className={TABLE}>
        <thead className={TABLE_HEAD}>
          <tr><th className={TH}>Claim</th><th className={TH}>Employee</th><th className={TH}>Your step</th><th className={TH}>You</th><th className={`${TH} text-right`}>Amount</th><th className={TH}>Now</th></tr>
        </thead>
        <tbody>
          {rows.map(({ step, claim }) => (
            <tr key={step.id} className={TABLE_ROW}>
              <td className={`${TD} ${TD_PRIMARY} whitespace-nowrap text-brand-600`}>{claim.number}</td>
              <td className={TD}>{claim.employeeName}<span className="block text-theme-xs text-gray-400">{claim.employeeCode}</span></td>
              <td className={`${TD} whitespace-nowrap`}>{step.label}</td>
              <td className={`${TD} whitespace-nowrap`}>{step.kind === 'payment' ? 'Payment done' : ACTION_WORD[step.state] ?? step.state}<span className="block text-theme-xs text-gray-400">{fmtDateTime(step.at)}</span></td>
              <td className={`${TD} whitespace-nowrap text-right font-semibold tabular-nums text-gray-800`}>{money(claim.total)}</td>
              <td className={TD}><StatusChip status={claim.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function ApprovalsPage() {
  const fetchInbox = useCallback(() => expenseApi.inbox(), []);
  const { data, loading, error, reload } = useLoad(fetchInbox, true, { live: true });
  const [tab, setTab] = useState('decide');
  const fetchDone = useCallback(async () => expenseApi.doneByMe((await expenseApi.getProfile()).employeeCode), []);
  const doneLoad = useLoad(fetchDone, tab === 'done', { live: true });
  const doneRows = doneLoad.data ?? [];
  const [open, setOpen] = useState(null);
  const [notice, setNotice] = useState('');
  const items = data ?? [];
  const shown = items.filter((i) => i.todo === tab);
  const count = (k) => (k === 'done' ? (doneLoad.data ? doneRows.length : '') : items.filter((i) => i.todo === k).length);
  const flagged = items.filter((i) => i.todo === 'decide' && (i.result === 'Exception' || i.result === 'Variance' || i.late)).length;
  const oldest = items.length ? Math.max(...items.map((i) => daysSince(i.since))) : 0;

  const done = async (action) => {
    setOpen(null);
    setNotice({ approve: 'Approved. It moves to the next step.', return: 'Returned to the employee.', reject: 'Rejected. The employee is told why.', pay: 'Payment done. The claim is closed and the employee is told.' }[action] || 'Done.');
    await reload();
    if (doneLoad.data) doneLoad.reload();
  };

  return (
    <ModulePage title="Approvals" description="Claims, advances and travel requests waiting for you." live>
      {notice && <Alert variant="success">{notice}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}
      <KpiStrip
        items={[
          { label: 'To decide', value: String(count('decide')), icon: 'outstanding', tone: 'warning' },
          { label: 'Ready to pay', value: String(count('pay')), icon: 'payments', tone: 'success' },
          { label: 'With flags', value: String(flagged), icon: 'queries', tone: 'error' },
          { label: 'Oldest waiting (days)', value: String(oldest), icon: 'auditLogs', tone: 'brand' },
        ]}
      />
      <div className={TABLE_WRAPPER}>
        <div className="flex flex-wrap gap-1.5 px-5 py-4 sm:px-6">
          {TABS.map((t) => (
            <button key={t.key} type="button" onClick={() => setTab(t.key)}
              className={`rounded-full px-3.5 py-1.5 text-theme-sm font-medium transition-all ${tab === t.key ? 'bg-brand-500 text-white shadow-theme-xs' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
              {t.label}<span className={`ml-1.5 text-theme-xs ${tab === t.key ? 'text-white/80' : 'text-gray-400'}`}>{count(t.key)}</span>
            </button>
          ))}
        </div>
        {tab === 'done' ? <DoneList rows={doneRows} loading={doneLoad.loading} error={doneLoad.error} /> : loading ? <Skeleton /> : (<>
          <ul className="divide-y divide-gray-100 border-t border-gray-100 md:hidden">
            {shown.length === 0 && <li><EmptyState icon="auditLogs" title={tab === 'decide' ? 'Nothing is waiting for you' : 'Nothing is ready to pay'} hint="New items appear here as they reach your step." /></li>}
            {shown.map((i) => (
              <li key={`${i.kind}-${i.id}-${i.todo}`} className="cursor-pointer px-4 py-3.5 active:bg-gray-50" onClick={() => setOpen(i)}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-theme-sm font-semibold text-brand-600">{i.number}</p>
                    <p className="truncate text-theme-xs text-gray-500">{i.employee_name}{i.grade ? ` · ${i.grade}` : ''}</p>
                  </div>
                  <p className="shrink-0 text-theme-sm font-semibold tabular-nums text-gray-800">{i.amount != null ? money(i.amount) : '—'}</p>
                </div>
                <p className="mt-1 truncate text-theme-sm text-gray-600">{i.purpose || '—'}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-theme-xs text-gray-500">
                  {i.result && <ResultPill result={i.result} />}{i.late && <span className="text-warning-700">Late</span>}
                  <span>{i.step_label}</span><span>· {daysSince(i.since) === 0 ? 'Today' : `${daysSince(i.since)}d`}</span>
                </div>
              </li>
            ))}
          </ul>
          <div className="custom-scrollbar hidden overflow-x-auto md:block">
            <table className={TABLE}>
              <thead className={TABLE_HEAD}>
                <tr>
                  <th className={TH}>Number</th><th className={TH}>Employee</th><th className={TH}>Type</th><th className={TH}>Purpose</th>
                  <th className={`${TH} text-right`}>Amount</th><th className={TH}>Result</th><th className={TH}>Your step</th><th className={TH}>Waiting</th>
                </tr>
              </thead>
              <tbody>
                {shown.length === 0 && (
                  <tr><td colSpan={8} className="p-0"><EmptyState icon="auditLogs" title={tab === 'decide' ? 'Nothing is waiting for you' : 'Nothing is ready to pay'} hint="New items appear here as they reach your step." /></td></tr>
                )}
                {shown.map((i) => (
                  <tr key={`${i.kind}-${i.id}-${i.todo}`} className={`${TABLE_ROW} cursor-pointer`} onClick={() => setOpen(i)}>
                    <td className={`${TD} ${TD_PRIMARY} whitespace-nowrap text-brand-600`}>{i.number}</td>
                    <td className={TD}>{i.employee_name}<span className="block text-theme-xs text-gray-400">{i.employee_code}{i.grade ? ` · ${i.grade}` : ''}</span></td>
                    <td className={TD}>{i.kind === 'claim' ? CARD_LABEL[i.sub] : KIND_LABEL[i.kind]}</td>
                    <td className={TD}><span className="block max-w-[240px] truncate" title={i.purpose}>{i.purpose || '—'}</span></td>
                    <td className={`${TD} whitespace-nowrap text-right font-semibold tabular-nums text-gray-800`}>{i.amount != null ? money(i.amount) : '—'}</td>
                    <td className={TD}>{i.result ? <ResultPill result={i.result} /> : '—'}{i.late && <span className="ml-1.5 text-theme-xs text-warning-700">Late</span>}</td>
                    <td className={`${TD} whitespace-nowrap`}>{i.step_label}</td>
                    <td className={`${TD} whitespace-nowrap`}>{daysSince(i.since) === 0 ? 'Today' : `${daysSince(i.since)} day${daysSince(i.since) === 1 ? '' : 's'}`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>)}
      </div>
      {open && <ReviewModal item={open} onClose={() => setOpen(null)} onDone={done} />}
    </ModulePage>
  );
}
