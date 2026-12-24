import { useMemo, useState } from 'react';
import Button from '../../components/common/Button.jsx';
import { PERIPH_ICON, PERIPH_TYPES, today } from './lib/constants.js';
import { saveRequisition } from './api/itrApi.js';
import { Avatar, FileDrop } from './ui.jsx';

const QUICK_ADD = ['Laptop', 'Monitor', 'Keyboard', 'Mouse', 'Headset', 'Printer'];
const blankRow = (type = 'Laptop') => ({ type, qty: 1, spec: '' });

// Soft form styles, used only on this form. The detail page keeps the shared styles in ui.jsx.
const SOFT =
  'w-full rounded-xl border border-gray-200 bg-gray-50/60 text-theme-sm text-gray-800 transition placeholder:text-gray-400 hover:border-gray-300 focus:border-brand-300 focus:bg-white focus:outline-none focus:ring-4 focus:ring-brand-500/10';
const INPUT = `${SOFT} h-11 px-3.5`;
const AREA = `${SOFT} min-h-[110px] resize-y px-3.5 py-3 leading-6`;
const CARD = 'rounded-3xl border border-gray-100 bg-white p-5 shadow-[0_1px_3px_rgba(16,24,40,0.04)] sm:p-7';

function FormSection({ num, title, note, children }) {
  return (
    <section className={CARD}>
      <div className="mb-5 flex items-center gap-3">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-50 text-theme-xs font-semibold text-brand-600">{num}</span>
        <div>
          <h3 className="text-base font-semibold text-gray-800">{title}</h3>
          {note && <p className="text-theme-xs text-gray-400">{note}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function Label({ children, req, htmlFor }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-theme-sm font-medium text-gray-700">
      {children}
      {req && <span className="ml-0.5 text-error-500">*</span>}
    </label>
  );
}

// A read-only profile value.
function Fact({ label, value }) {
  return (
    <div className="min-w-0">
      <p className="text-theme-xs text-gray-400">{label}</p>
      <p className="mt-0.5 truncate text-theme-sm font-medium text-gray-700" title={String(value ?? '')}>{value || '—'}</p>
    </div>
  );
}

// Person with avatar, name and employee code.
function Person({ name, code, size }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar name={name} size={size} />
      <div className="min-w-0">
        <p className="truncate text-theme-sm font-semibold text-gray-800">{name || '—'}</p>
        {code && <p className="font-mono text-theme-xs text-gray-400">{code}</p>}
      </div>
    </div>
  );
}

// New / Edit requisition. `record` is the full row from itr_get, or null for a new one.
export default function RequisitionForm({ record, access, colleagues, notify, onBack, onSaved }) {
  const me = access.me || {};
  const [forId, setForId] = useState(record?.request_for_id && record.request_for_id !== me.id ? record.request_for_id : 'self');
  const [reqDate, setReqDate] = useState(record?.req_date || today());
  const [justification, setJustification] = useState(record?.justification || '');
  const [items, setItems] = useState(() => (record?.peripherals?.length ? record.peripherals.map((p) => ({ type: p.type, qty: p.qty, spec: p.spec || '' })) : [blankRow()]));
  const [docs, setDocs] = useState(record?.attachments || []);
  const [saving, setSaving] = useState('');

  const wasSubmitted = record?.status === 'Submitted';
  const colleague = useMemo(() => colleagues.find((c) => c.id === forId) || null, [colleagues, forId]);
  // A colleague picked earlier who is no longer in the list (moved branch) still shows from the record.
  const forMissing = forId !== 'self' && !colleague;
  const totalQty = items.reduce((n, r) => n + (Number(r.qty) || 0), 0);

  const setItem = (i, key, value) => setItems((rows) => rows.map((r, j) => (j === i ? { ...r, [key]: value } : r)));
  const bumpQty = (i, d) => setItems((rows) => rows.map((r, j) => (j === i ? { ...r, qty: Math.min(99, Math.max(1, (Number(r.qty) || 1) + d)) } : r)));
  const addRow = (type) => setItems((rows) => [...rows, blankRow(type)]);

  async function save(status) {
    const rows = items.filter((r) => r.type);
    if (status === 'Submitted') {
      if (!justification.trim()) return notify('Please enter a justification.', 'error');
      if (!rows.length) return notify('Add at least one peripheral item.', 'error');
      if (!access.manager) return notify('No reporting manager on your profile', 'error', 'Ask the administrator to set it before you submit.');
    }
    if (rows.some((r) => !(Number(r.qty) >= 1 && Number(r.qty) <= 99))) return notify('Quantity must be between 1 and 99.', 'error');
    setSaving(status);
    try {
      const res = await saveRequisition({
        id: record?.id,
        status,
        data: {
          request_for_id: forId === 'self' ? null : forId,
          req_date: reqDate,
          justification: justification.trim(),
          peripherals: rows.map((r) => ({ type: r.type, qty: Number(r.qty), spec: r.spec.trim() })),
          attachments: docs.map(({ name, size, b64 }) => ({ name, size, b64 })),
        },
      });
      if (status === 'Draft') notify('Draft saved', 'info', `${res.reqNumber} is saved as a draft.`);
      else notify('Requisition submitted', 'success', `${res.reqNumber} has gone to ${access.manager?.name || 'your manager'} for approval.`);
      onSaved(res.id);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving('');
    }
  }

  return (
    <div className="mx-auto max-w-4xl animate-fade-in-up pb-4">
      {/* Header */}
      <div className="mb-6">
        <button type="button" onClick={onBack} className="mb-3 inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-theme-xs font-medium text-gray-500 transition hover:bg-gray-100 hover:text-gray-700">
          ← IT Peripherals
        </button>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-title-sm font-semibold text-gray-800">{record ? 'Edit Requisition' : 'New Requisition'}</h1>
          {record?.req_number && <span className="rounded-full bg-gray-100 px-3 py-1 font-mono text-theme-xs font-medium text-gray-600">{record.req_number}</span>}
        </div>
        <p className="mt-1 text-theme-sm text-gray-500">Request IT peripherals for yourself or a colleague of your branch.</p>
      </div>

      {wasSubmitted && (
        <div className="mb-5 rounded-2xl bg-warning-50 px-5 py-4 text-theme-sm leading-6 text-warning-800">
          This requisition is already submitted. If you save it, the approval starts again: <b>Save as Draft</b> takes it back from your manager, and <b>Submit</b> sends it again.
        </div>
      )}

      <div className="flex flex-col gap-5">
        {/* 1. Requestor */}
        <FormSection num="1" title="Requestor" note="From your profile">
          <div className="rounded-2xl bg-gray-50/80 p-4 sm:p-5">
            <Person name={me.name} code={me.employeeId} size="lg" />
            <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-gray-100 pt-4 md:grid-cols-4">
              <Fact label="Designation" value={me.designation} />
              <Fact label="Department" value={me.department} />
              <Fact label="Grade" value={me.grade} />
              <Fact label="Branch / Location" value={me.branch} />
            </div>
          </div>

          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <div>
              <Label htmlFor="itr-date" req>Date</Label>
              <input id="itr-date" type="date" className={INPUT} value={reqDate} onChange={(e) => setReqDate(e.target.value)} />
            </div>
            <div>
              <Label>Approving manager</Label>
              {access.manager ? (
                <div className="flex h-11 items-center gap-2.5 rounded-xl bg-gray-50/80 px-3.5">
                  <Avatar name={access.manager.name} size="sm" />
                  <span className="truncate text-theme-sm font-medium text-gray-700">{access.manager.name}</span>
                  <span className="ml-auto font-mono text-theme-xs text-gray-400">{access.manager.employeeId}</span>
                </div>
              ) : (
                <div className="flex h-11 items-center rounded-xl bg-error-50 px-3.5 text-theme-sm font-medium text-error-700">No reporting manager</div>
              )}
              <p className="mt-1.5 text-theme-xs text-gray-400">
                {access.manager ? 'Your reporting manager approves first, then the IT Head.' : 'Not set on your profile. You can save a draft, but not submit.'}
              </p>
            </div>
          </div>
        </FormSection>

        {/* 2. Request For */}
        <FormSection num="2" title="Request For" note="Yourself, or a colleague of your branch">
          <div className="sm:max-w-md">
            <Label htmlFor="itr-for" req>Employee</Label>
            <select id="itr-for" className={INPUT} value={forId} onChange={(e) => setForId(e.target.value)}>
              <option value="self">Self</option>
              {forMissing && <option value={forId}>{record?.requester_name || 'Selected employee'}</option>}
              {colleagues.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.employee_id ? ` (${c.employee_id})` : ''}
                </option>
              ))}
            </select>
          </div>
          {forId !== 'self' && (
            <div className="mt-4 rounded-2xl bg-brand-25 p-4 sm:p-5">
              <Person name={colleague?.name || record?.requester_name} code={colleague?.employee_id || record?.requester_userid} />
              <div className="mt-4 grid grid-cols-3 gap-x-6 border-t border-brand-100/60 pt-4">
                <Fact label="Designation" value={colleague?.designation ?? record?.requester_designation} />
                <Fact label="Department" value={colleague?.department ?? record?.requester_department} />
                <Fact label="Grade" value={colleague?.grade ?? record?.requester_grade} />
              </div>
            </div>
          )}
        </FormSection>

        {/* 3. Peripherals */}
        <FormSection num="3" title="Peripherals Requested" note={`${items.length} ${items.length === 1 ? 'item' : 'items'} · ${totalQty} total qty`}>
          <div className="mb-6">
            <Label htmlFor="itr-justification" req>Justification</Label>
            <textarea id="itr-justification" className={AREA} value={justification} maxLength={1000} onChange={(e) => setJustification(e.target.value)} placeholder="Explain why this peripheral is needed…" />
            <p className="mt-1 text-right text-theme-xs text-gray-400">{justification.length}/1000</p>
          </div>

          <div className="flex flex-col gap-3">
            {items.length === 0 && (
              <p className="rounded-2xl border border-dashed border-gray-200 px-4 py-8 text-center text-theme-sm text-gray-400">No items yet. Add one below.</p>
            )}
            {items.map((r, i) => (
              <div key={i} className="group rounded-2xl border border-gray-100 bg-gray-50/50 p-3 transition hover:border-gray-200 sm:p-4">
                <div className="grid grid-cols-[auto_1fr_auto] items-center gap-3 sm:grid-cols-[auto_minmax(0,1.1fr)_auto_minmax(0,1.4fr)_auto]">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-lg shadow-theme-xs" aria-hidden="true">{PERIPH_ICON[r.type] || '📦'}</span>

                  <select className={`${INPUT} h-10 bg-white`} value={r.type} onChange={(e) => setItem(i, 'type', e.target.value)} aria-label={`Peripheral type, row ${i + 1}`}>
                    {PERIPH_TYPES.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => setItems((rows) => rows.filter((_, j) => j !== i))}
                    aria-label={`Remove row ${i + 1}`}
                    className="flex h-9 w-9 items-center justify-center rounded-full text-gray-400 transition hover:bg-error-50 hover:text-error-500 sm:order-last"
                  >
                    ✕
                  </button>

                  <div className="col-span-3 flex items-center gap-3 sm:col-span-1">
                    <div className="flex h-10 items-center rounded-full border border-gray-200 bg-white">
                      <button type="button" onClick={() => bumpQty(i, -1)} className="h-full w-9 rounded-l-full text-gray-500 transition hover:bg-gray-100" aria-label="Decrease quantity">−</button>
                      <input
                        type="number"
                        min={1}
                        max={99}
                        value={r.qty}
                        onChange={(e) => setItem(i, 'qty', e.target.value)}
                        aria-label={`Quantity, row ${i + 1}`}
                        className="h-full w-10 min-w-0 bg-transparent text-center text-theme-sm font-semibold text-gray-800 focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                      />
                      <button type="button" onClick={() => bumpQty(i, 1)} className="h-full w-9 rounded-r-full text-gray-500 transition hover:bg-gray-100" aria-label="Increase quantity">+</button>
                    </div>
                    <span className="text-theme-xs text-gray-400 sm:hidden">Qty</span>
                  </div>

                  <input
                    className={`${INPUT} col-span-3 h-10 bg-white sm:col-span-1`}
                    value={r.spec}
                    maxLength={200}
                    onChange={(e) => setItem(i, 'spec', e.target.value)}
                    placeholder="Specification / model (optional)"
                    aria-label={`Specification, row ${i + 1}`}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => addRow('Laptop')} className="rounded-full bg-brand-50 px-4 py-2 text-theme-xs font-semibold text-brand-600 transition hover:bg-brand-100">
              + Add item
            </button>
            <span className="ml-1 text-theme-xs text-gray-400">Quick add:</span>
            {QUICK_ADD.map((t) => (
              <button key={t} type="button" onClick={() => addRow(t)} className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3 py-1.5 text-theme-xs text-gray-600 transition hover:border-brand-200 hover:bg-brand-25 hover:text-brand-600">
                <span aria-hidden="true">{PERIPH_ICON[t]}</span>
                {t}
              </button>
            ))}
          </div>
        </FormSection>

        {/* 4. Documents */}
        <FormSection num="4" title="Supporting Documents" note="Optional">
          <FileDrop files={docs} onChange={setDocs} onReject={(m) => notify(m, 'error')} />
        </FormSection>

        {/* Actions */}
        <div className="sticky bottom-4 z-10 flex flex-col-reverse gap-2 rounded-3xl border border-gray-100 bg-white/90 px-5 py-4 shadow-theme-lg backdrop-blur sm:flex-row sm:items-center sm:justify-end">
          <Button variant="secondary" onClick={onBack} disabled={Boolean(saving)}>
            Cancel
          </Button>
          <Button variant="secondary" onClick={() => save('Draft')} isLoading={saving === 'Draft'} disabled={Boolean(saving)}>
            Save as Draft
          </Button>
          <Button onClick={() => save('Submitted')} isLoading={saving === 'Submitted'} disabled={Boolean(saving)}>
            Submit for Approval
          </Button>
        </div>
      </div>
    </div>
  );
}
