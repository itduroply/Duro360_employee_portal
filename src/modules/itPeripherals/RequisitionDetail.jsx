import { useCallback, useEffect, useRef, useState } from 'react';
import Alert from '../../components/common/Alert.jsx';
import Button from '../../components/common/Button.jsx';
import Modal from '../../components/common/Modal.jsx';
import { PERIPH_ICON, STEPS, fmtDate, fmtDateTime, progressOf, today } from './lib/constants.js';
import { buildPrintHtml } from './lib/printHtml.js';
import { activityLog, decideRequisition, deleteRequisition, editRemark, getRequisition, issueRequisition, saveRequisition } from './api/itrApi.js';
import { AREA, Avatar, Field, FileDrop, FileList, INPUT, Info, Section, StatusPill } from './ui.jsx';

// One requisition: details, approval trail and the actions open to the signed-in person.
export default function RequisitionDetail({ id, access, notify, onBack, onEdit, onChanged }) {
  const [req, setReq] = useState(null);
  const [state, setState] = useState({ loading: true, error: '' });
  const [actionDocs, setActionDocs] = useState([]);
  const [modal, setModal] = useState(null); // { kind: 'approve'|'reject'|'remark', step?, remark }
  const [busy, setBusy] = useState(false);
  const [issue, setIssue] = useState({ issued_at: today(), model_no: '', prev_user: '', purchase_date: '' });
  const [printHtml, setPrintHtml] = useState('');
  const [history, setHistory] = useState(null);
  const frameRef = useRef(null);

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true }));
    try {
      const row = await getRequisition(id);
      if (!row) throw new Error('This requisition does not exist, or you may not open it.');
      setReq(row);
      setState({ loading: false, error: '' });
    } catch (err) {
      setState({ loading: false, error: err.message });
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (state.loading && !req) return <div className="rounded-2xl border border-gray-200 bg-white px-6 py-16 text-center text-theme-sm text-gray-400">Loading requisition…</div>;
  if (state.error && !req) {
    return (
      <div className="flex flex-col gap-4">
        <BackLink onBack={onBack} />
        <Alert variant="error">{state.error}</Alert>
      </div>
    );
  }

  const a = req.actions || {};
  const items = Array.isArray(req.peripherals) ? req.peripherals : [];
  const totalQty = items.reduce((s, p) => s + (Number(p.qty) || 0), 0);
  const isSelf = !req.raised_by_name || req.raised_by_name === req.requester_name;
  const allDocs = [
    ...(req.attachments || []).map((f) => ({ ...f, stage: 'Requestor' })),
    ...(req.bm_attachments || []).map((f) => ({ ...f, stage: 'Manager' })),
    ...(req.it_attachments || []).map((f) => ({ ...f, stage: 'IT Head' })),
  ];
  const decideStep = a.managerDecide ? 'Step 1 · Reporting Manager' : a.itDecide ? 'Step 2 · IT Head' : '';
  const hasActions = a.edit || a.submit || a.delete || a.managerDecide || a.itDecide || a.managerRemark || a.itRemark;

  async function run(fn, done) {
    setBusy(true);
    try {
      await fn();
      if (done) notify(...done);
      setModal(null);
      setActionDocs([]);
      await load();
      onChanged?.();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  function confirmModal() {
    const remark = (modal.remark || '').trim();
    if (modal.kind === 'reject' && !remark) return notify('Please enter a reason for rejection.', 'error');
    if (modal.kind === 'remark') return run(() => editRemark(req.id, modal.step, remark), ['Remark updated', 'success']);
    const docs = actionDocs.map(({ name, size, b64 }) => ({ name, size, b64 }));
    const who = a.managerDecide ? 'manager' : 'IT Head';
    const done =
      modal.kind === 'approve'
        ? [`Approved as ${who}`, 'success', a.managerDecide ? 'The IT Head and the requester are notified by mail.' : 'The requester is notified. IT can now issue the items.']
        : [`Rejected as ${who}`, 'error', 'The requester is notified by mail.'];
    return run(() => decideRequisition(req.id, modal.kind, remark, docs), done);
  }

  async function submitDraft() {
    if (!window.confirm('Submit this requisition for approval?')) return;
    await run(
      () =>
        saveRequisition({
          id: req.id,
          status: 'Submitted',
          data: { request_for_id: req.request_for_id, req_date: req.req_date, justification: req.justification, peripherals: req.peripherals, attachments: req.attachments },
        }),
      ['Requisition submitted', 'success', 'Your manager is notified and will review it.']
    );
  }

  async function remove() {
    if (!window.confirm('Delete this draft? This cannot be undone.')) return;
    try {
      await deleteRequisition(req.id);
      notify('Draft deleted', 'success');
      onChanged?.();
      onBack();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function showHistory() {
    setHistory({ rows: [], loading: true, error: '' });
    try {
      setHistory({ rows: await activityLog(req.id), loading: false, error: '' });
    } catch (err) {
      setHistory({ rows: [], loading: false, error: err.message });
    }
  }

  return (
    <div className="animate-fade-in-up">
      {/* Header */}
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <BackLink onBack={onBack} />
          <h1 className="flex flex-wrap items-center gap-3 text-title-sm font-semibold text-gray-800">
            <span className="font-mono">{req.req_number}</span>
            <StatusPill status={req.status} />
          </h1>
          <p className="mt-1 text-theme-sm text-gray-500">
            Raised {fmtDateTime(req.created_at)} by {req.raised_by_name || '—'}
            {req.submitted_at ? ` · submitted ${fmtDateTime(req.submitted_at)}` : ''}
          </p>
        </div>
        <div className="flex gap-2">
          {access.isIT && (
            <Button variant="secondary" size="sm" onClick={showHistory}>
              🕘 History
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={() => setPrintHtml(buildPrintHtml(req))}>
            🖨 Print
          </Button>
        </div>
      </div>

      {/* Progress */}
      <Stepper req={req} />

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-5">
          <Section title="Requestor & Request For">
            <div className="grid gap-5 md:grid-cols-2">
              <PersonCard role="Requestor" name={req.raised_by_name} code={req.raised_by_userid} />
              <PersonCard role={isSelf ? 'Request For · Self' : 'Request For'} name={req.requester_name} code={req.requester_userid} highlight={!isSelf} />
            </div>
            <div className="mt-5 grid grid-cols-2 gap-4 border-t border-gray-100 pt-5 md:grid-cols-5">
              <Info label="Designation" value={req.requester_designation} />
              <Info label="Department" value={req.requester_department} />
              <Info label="Grade" value={req.requester_grade} />
              <Info label="Branch / Location" value={req.requester_branch} />
              <Info label="Date" value={fmtDate(req.req_date)} />
            </div>
          </Section>

          <Section title="Justification">
            <p className="whitespace-pre-wrap text-theme-sm leading-relaxed text-gray-700">{req.justification || <span className="text-gray-400">No justification given.</span>}</p>
          </Section>

          <Section title="Peripherals" note={`${items.length} line${items.length === 1 ? '' : 's'} · ${totalQty} item${totalQty === 1 ? '' : 's'}`}>
            <div className="overflow-hidden rounded-2xl border border-gray-200">
              <table className="w-full text-left">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="w-12 px-4 py-3 text-theme-xs font-medium text-gray-500">#</th>
                    <th className="px-4 py-3 text-theme-xs font-medium text-gray-500">Peripheral</th>
                    <th className="w-20 px-4 py-3 text-center text-theme-xs font-medium text-gray-500">Qty</th>
                    <th className="px-4 py-3 text-theme-xs font-medium text-gray-500">Specification</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((p, i) => (
                    <tr key={i} className="border-t border-gray-100">
                      <td className="px-4 py-3 text-theme-xs text-gray-400">{i + 1}</td>
                      <td className="px-4 py-3">
                        <span className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gray-100 text-base" aria-hidden="true">{PERIPH_ICON[p.type] || '📦'}</span>
                          <span className="text-theme-sm font-medium text-gray-800">{p.type}</span>
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="inline-flex min-w-8 justify-center rounded-lg bg-brand-50 px-2 py-0.5 text-theme-sm font-semibold text-brand-600">{p.qty}</span>
                      </td>
                      <td className="px-4 py-3 text-theme-sm text-gray-500">{p.spec || '—'}</td>
                    </tr>
                  ))}
                  {!items.length && (
                    <tr>
                      <td colSpan={4} className="px-4 py-6 text-center text-theme-sm text-gray-400">No items.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Section>

          {allDocs.length > 0 && (
            <Section title="Attached Documents" note={`${allDocs.length}`}>
              <FileList files={allDocs} />
            </Section>
          )}

          {req.status === 'Issued' && (
            <Section title="Issue Details" note="IT Dept.">
              <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
                <Info label="Date of Issue" value={fmtDate(req.issued_at)} />
                <Info label="Model No." value={req.model_no} />
                <Info label="Previous User" value={req.prev_user} />
                <Info label="Date of Purchase" value={fmtDate(req.purchase_date)} />
                <Info label="Issued By" value={req.issued_by_name} />
              </div>
            </Section>
          )}
        </div>

        <aside className="flex flex-col gap-5 xl:sticky xl:top-24 xl:self-start">
          {/* Your action */}
          <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-theme-sm">
            <div className="border-b border-gray-100 px-5 py-3.5">
              <h3 className="text-theme-sm font-semibold text-gray-800">Your Action</h3>
              {decideStep && <p className="mt-0.5 text-theme-xs font-medium uppercase tracking-wide text-brand-600">{decideStep}</p>}
            </div>
            <div className="flex flex-col gap-3 px-5 py-4">
              {(a.managerDecide || a.itDecide) && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <Button onClick={() => setModal({ kind: 'approve', remark: '' })} className="!bg-success-500 hover:!bg-success-600">
                      ✓ {a.itDecide ? 'Approve & Arrange' : 'Approve'}
                    </Button>
                    <Button variant="danger" onClick={() => setModal({ kind: 'reject', remark: '' })}>
                      ✕ Reject
                    </Button>
                  </div>
                  <div className="border-t border-gray-100 pt-3">
                    <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-gray-400">Attach documents with your decision</p>
                    <FileDrop files={actionDocs} onChange={setActionDocs} onReject={(m) => notify(m, 'error')} title="Attach supporting documents" hint="Optional · up to 5 MB each" />
                  </div>
                </>
              )}
              {a.edit && (
                <Button variant="secondary" onClick={() => onEdit(req)} className="w-full">
                  ✎ {req.status === 'Draft' ? 'Edit' : 'Edit & Resubmit'}
                </Button>
              )}
              {a.submit && (
                <Button onClick={submitDraft} disabled={busy} className="w-full">
                  ↑ Submit for Approval
                </Button>
              )}
              {a.delete && (
                <Button variant="secondary" onClick={remove} className="w-full !text-error-600">
                  Delete Draft
                </Button>
              )}
              {a.managerRemark && (
                <Button variant="secondary" size="sm" onClick={() => setModal({ kind: 'remark', step: 'manager', remark: req.bm_remark || '' })}>
                  ✎ Edit Manager Remark
                </Button>
              )}
              {a.itRemark && (
                <Button variant="secondary" size="sm" onClick={() => setModal({ kind: 'remark', step: 'it', remark: req.it_remark || '' })}>
                  ✎ Edit IT Head Remark
                </Button>
              )}
              {!hasActions && !a.issue && (
                <p className="rounded-xl bg-gray-50 px-3 py-3 text-theme-sm text-gray-500">
                  No action needed from you. Current status: <b className="text-gray-700">{req.status}</b>
                  {req.status === 'Submitted' && req.manager_name ? `, waiting for ${req.manager_name}.` : '.'}
                </p>
              )}
            </div>
          </div>

          {/* Issue (IT) */}
          {a.issue && (
            <div className="overflow-hidden rounded-2xl border border-brand-200 bg-white shadow-theme-sm">
              <div className="border-b border-brand-100 bg-brand-25 px-5 py-3.5">
                <h3 className="text-theme-sm font-semibold text-gray-800">Issue Details</h3>
                <p className="text-theme-xs text-gray-500">IT Dept. fills this in when the items are handed over.</p>
              </div>
              <div className="grid gap-3 px-5 py-4">
                <Field label="Date of Issue">
                  <input type="date" className={INPUT} value={issue.issued_at} onChange={(e) => setIssue({ ...issue, issued_at: e.target.value })} />
                </Field>
                <Field label="Model No.">
                  <input className={INPUT} value={issue.model_no} maxLength={100} placeholder="e.g. HP LaserJet M1136" onChange={(e) => setIssue({ ...issue, model_no: e.target.value })} />
                </Field>
                <Field label="Previous User (if any)">
                  <input className={INPUT} value={issue.prev_user} maxLength={100} placeholder="Name or employee ID" onChange={(e) => setIssue({ ...issue, prev_user: e.target.value })} />
                </Field>
                <Field label="Date of Purchase">
                  <input type="date" className={INPUT} value={issue.purchase_date} onChange={(e) => setIssue({ ...issue, purchase_date: e.target.value })} />
                </Field>
                <Button
                  isLoading={busy}
                  onClick={() => run(() => issueRequisition(req.id, issue), ['Peripheral issued', 'success', 'The requester is notified to collect the items.'])}
                  className="mt-1 w-full"
                >
                  Mark as Issued
                </Button>
              </div>
            </div>
          )}

          {/* Approval trail */}
          <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-theme-sm">
            <div className="border-b border-gray-100 px-5 py-3.5">
              <h3 className="text-theme-sm font-semibold text-gray-800">Approval Trail</h3>
            </div>
            <Trail req={req} />
          </div>
        </aside>
      </div>

      {/* Approve / reject / edit remark */}
      <Modal
        open={Boolean(modal)}
        locked={busy}
        title={modal?.kind === 'remark' ? 'Edit Remark' : modal?.kind === 'reject' ? 'Reject Requisition' : 'Approve Requisition'}
        subtitle={modal?.kind === 'reject' ? 'A reason is required. The requester will see it.' : modal?.kind === 'remark' ? 'Update your remark on this requisition.' : 'Add a remark if you want (optional).'}
        onClose={() => setModal(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModal(null)} disabled={busy}>
              Cancel
            </Button>
            <Button
              variant={modal?.kind === 'reject' ? 'danger' : 'primary'}
              isLoading={busy}
              onClick={confirmModal}
              className={modal?.kind === 'approve' ? '!bg-success-500 hover:!bg-success-600' : ''}
            >
              {modal?.kind === 'remark' ? 'Save Remark' : modal?.kind === 'reject' ? 'Reject' : 'Approve'}
            </Button>
          </>
        }
      >
        <textarea
          autoFocus
          className={AREA}
          value={modal?.remark || ''}
          maxLength={500}
          onChange={(e) => setModal((m) => ({ ...m, remark: e.target.value }))}
          placeholder={modal?.kind === 'reject' ? 'Reason for rejection…' : 'Enter your remark…'}
        />
        {modal?.kind !== 'remark' && actionDocs.length > 0 && <p className="mt-2 text-theme-xs text-gray-500">{actionDocs.length} document(s) will be attached with your decision.</p>}
      </Modal>

      {/* Print preview */}
      <Modal
        open={Boolean(printHtml)}
        size="2xl"
        title="Preview — IT Peripherals Requisition"
        onClose={() => setPrintHtml('')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setPrintHtml('')}>
              Close
            </Button>
            <Button onClick={() => frameRef.current?.contentWindow?.print()}>🖨 Print / Save PDF</Button>
          </>
        }
      >
        <iframe ref={frameRef} title="Print preview" srcDoc={printHtml} className="h-[70vh] w-full rounded-lg border border-gray-200 bg-white" />
      </Modal>

      {/* Activity history */}
      <Modal open={Boolean(history)} title={`Activity history — ${req.req_number}`} onClose={() => setHistory(null)}>
        {history?.loading && <p className="text-theme-xs text-gray-400">Loading…</p>}
        {history?.error && <p className="text-theme-xs text-error-600">{history.error}</p>}
        {history && !history.loading && !history.error && history.rows.length === 0 && <p className="text-theme-xs text-gray-400">No activity recorded.</p>}
        {history?.rows.map((h, i) => (
          <div key={i} className="border-b border-gray-100 py-2.5 last:border-0">
            <p className="text-theme-xs font-semibold text-gray-800">
              {h.action}
              {(h.from_status || h.to_status) && ` · ${h.from_status || '—'} → ${h.to_status || '—'}`}
            </p>
            <p className="text-[11px] text-gray-400">
              {h.actor_name ? `${h.actor_name}${h.actor_userid ? ` (${h.actor_userid})` : ''}` : 'Unknown'} · {fmtDateTime(h.created_at)}
            </p>
            {h.remarks && <p className="mt-0.5 text-[11px] text-gray-700">Remark: {h.remarks}</p>}
          </div>
        ))}
      </Modal>
    </div>
  );
}

function BackLink({ onBack }) {
  return (
    <button type="button" onClick={onBack} className="mb-1 inline-flex items-center gap-1 text-theme-xs font-medium text-gray-500 hover:text-brand-600">
      ← IT Peripherals
    </button>
  );
}

function PersonCard({ role, name, code, highlight = false }) {
  return (
    <div className={`flex items-center gap-3 rounded-2xl border p-3.5 ${highlight ? 'border-brand-100 bg-brand-25' : 'border-gray-100 bg-gray-50/70'}`}>
      <Avatar name={name} />
      <div className="min-w-0">
        <p className="text-[11px] font-medium uppercase tracking-wide text-gray-400">{role}</p>
        <p className="truncate text-theme-sm font-semibold text-gray-800">{name || '—'}</p>
        {code && <p className="font-mono text-theme-xs text-gray-400">{code}</p>}
      </div>
    </div>
  );
}

// Horizontal progress: Raised -> Manager -> IT Head -> Issued.
function Stepper({ req }) {
  const { done, failedAt } = progressOf(req);
  const dates = [req.submitted_at || req.created_at, req.bm_approved_at, req.it_approved_at, req.issued_at];
  const names = [req.raised_by_name, req.bm_name || req.manager_name, req.it_name, req.issued_by_name];
  return (
    <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white px-5 py-5 shadow-theme-xs sm:px-8">
      <ol className="flex min-w-[560px] items-start">
        {STEPS.map((label, i) => {
          const failed = i === failedAt;
          const ok = !failed && i < done;
          const current = !failed && failedAt < 0 && i === done && req.status !== 'Draft';
          return (
            <li key={label} className="flex flex-1 items-start last:flex-none">
              <div className="flex w-28 flex-col items-center text-center">
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-full text-theme-sm font-bold transition ${
                    failed
                      ? 'bg-error-500 text-white shadow-theme-md'
                      : ok
                        ? 'bg-success-500 text-white shadow-theme-md'
                        : current
                          ? 'animate-pulse bg-warning-50 text-warning-600 ring-2 ring-warning-400'
                          : 'bg-gray-100 text-gray-400'
                  }`}
                >
                  {failed ? '✕' : ok ? '✓' : i + 1}
                </span>
                <p className={`mt-2 text-theme-xs font-semibold ${failed ? 'text-error-600' : ok ? 'text-gray-800' : current ? 'text-warning-700' : 'text-gray-400'}`}>{label}</p>
                <p className="mt-0.5 max-w-full truncate text-[11px] text-gray-400" title={names[i] || ''}>
                  {failed ? 'Rejected' : ok ? names[i] || '' : current ? 'In progress' : req.status === 'Draft' && i === 0 ? 'Draft' : 'Waiting'}
                </p>
                {ok && dates[i] && <p className="text-[10px] text-gray-400">{fmtDate(dates[i])}</p>}
              </div>
              {i < STEPS.length - 1 && <span className={`mt-5 h-0.5 flex-1 rounded-full ${i + 1 < done && failedAt !== i + 1 ? 'bg-success-400' : 'bg-gray-200'}`} />}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

// Vertical timeline with names, dates and remarks.
function Trail({ req }) {
  const rejectedBy = req.status === 'Rejected' ? req.rejected_by_role : null;
  const steps = [
    {
      role: 'Requestor',
      name: req.raised_by_name,
      state: req.status === 'Draft' ? 'pending' : 'done',
      date: req.submitted_at || req.created_at,
      note: req.status === 'Draft' ? 'Not submitted yet' : 'Submitted',
    },
    {
      role: 'Reporting Manager',
      name: req.bm_name || req.manager_name || 'Awaiting',
      state: req.bm_approved_at ? 'done' : rejectedBy === 'branch_manager' ? 'rejected' : 'pending',
      date: req.bm_approved_at || (rejectedBy === 'branch_manager' ? req.rejected_at : null),
      remark: req.bm_remark,
    },
    {
      role: 'IT Head',
      name: req.it_name || 'Awaiting',
      state: req.it_approved_at ? 'done' : rejectedBy === 'it_head' ? 'rejected' : 'pending',
      date: req.it_approved_at || (rejectedBy === 'it_head' ? req.rejected_at : null),
      remark: req.it_remark,
    },
    {
      role: 'Issued by IT',
      name: req.issued_by_name || 'Awaiting',
      state: req.issued_at ? 'done' : 'pending',
      date: req.issued_at,
      remark: req.model_no ? `Model: ${req.model_no}` : '',
    },
  ];
  const tone = { done: 'bg-success-500 text-white', rejected: 'bg-error-500 text-white', pending: 'bg-gray-100 text-gray-400' };
  const mark = { done: '✓', rejected: '✕', pending: '…' };
  return (
    <ol className="px-5 py-4">
      {steps.map((s, i) => (
        <li key={s.role} className="relative flex gap-3 pb-5 last:pb-0">
          {i < steps.length - 1 && <span className={`absolute left-[15px] top-8 h-[calc(100%-24px)] w-0.5 ${s.state === 'done' ? 'bg-success-200' : 'bg-gray-100'}`} />}
          <span className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-theme-xs font-bold ${tone[s.state]}`}>{mark[s.state]}</span>
          <div className="min-w-0 pt-0.5">
            <p className="text-[11px] font-medium uppercase tracking-wide text-gray-400">{s.role}</p>
            <p className={`text-theme-sm font-medium ${s.state === 'pending' ? 'text-gray-500' : 'text-gray-800'}`}>{s.name || '—'}</p>
            {s.date && <p className="text-[11px] text-gray-400">{fmtDateTime(s.date)}</p>}
            {s.remark && <p className={`mt-1 rounded-lg px-2.5 py-1.5 text-theme-xs italic ${s.state === 'rejected' ? 'bg-error-50 text-error-700' : 'bg-gray-50 text-gray-600'}`}>“{s.remark}”</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}
