import { useMemo, useState } from 'react';
import Button from '../../components/common/Button.jsx';
import { PERIPH_ICON, PERIPH_TYPES, today } from './lib/constants.js';
import { saveRequisition } from './api/itrApi.js';
import { AREA, Avatar, CELL, Field, FileDrop, INPUT, Info, Section } from './ui.jsx';

const QUICK_ADD = ['Laptop', 'Monitor', 'Keyboard', 'Mouse', 'Headset', 'Printer'];
const blankRow = (type = 'Laptop') => ({ type, qty: 1, spec: '' });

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
    <div className="animate-fade-in-up">
      {/* Header */}
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <button type="button" onClick={onBack} className="mb-1 inline-flex items-center gap-1 text-theme-xs font-medium text-gray-500 hover:text-brand-600">
            ← IT Peripherals
          </button>
          <h1 className="flex flex-wrap items-center gap-3 text-title-sm font-semibold text-gray-800">
            {record ? 'Edit Requisition' : 'New Requisition'}
            {record?.req_number && <span className="rounded-lg bg-brand-50 px-2.5 py-1 font-mono text-theme-sm font-medium text-brand-600">{record.req_number}</span>}
          </h1>
          <p className="mt-1 text-theme-sm text-gray-500">Request IT peripherals for yourself or a colleague of your branch.</p>
        </div>
      </div>

      {wasSubmitted && (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-warning-200 bg-warning-50 px-4 py-3 text-theme-sm text-warning-800">
          <span aria-hidden="true">⚠</span>
          <p>
            This requisition is already submitted. If you save it, the approval starts again: <b>Save as Draft</b> takes it back from your manager, and <b>Submit</b> sends it again.
          </p>
        </div>
      )}

      <div className="flex min-w-0 flex-col gap-5">
          {/* 1. Requestor */}
          <Section num="1" title="Requestor" note="from your profile">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3 sm:w-64">
                <Avatar name={me.name} size="lg" />
                <div className="min-w-0">
                  <p className="truncate text-theme-sm font-semibold text-gray-800">{me.name || '—'}</p>
                  <p className="font-mono text-theme-xs text-gray-400">{me.employeeId || ''}</p>
                </div>
              </div>
              <div className="grid flex-1 grid-cols-2 gap-4 md:grid-cols-4">
                <Info label="Designation" value={me.designation} />
                <Info label="Department" value={me.department} />
                <Info label="Grade" value={me.grade} />
                <Info label="Branch / Location" value={me.branch} />
              </div>
            </div>
            <div className="mt-5 grid gap-4 border-t border-gray-100 pt-5 sm:grid-cols-2">
              <Field label="Date" req>
                <input type="date" className={INPUT} value={reqDate} onChange={(e) => setReqDate(e.target.value)} />
              </Field>
              <Field label="Approving manager" hint={access.manager ? 'Your reporting manager approves first, then the IT Head.' : 'Not set on your profile. You can save a draft, but not submit.'}>
                <div className={`flex h-11 items-center gap-2 rounded-xl border px-3.5 text-theme-sm ${access.manager ? 'border-gray-200 bg-gray-50 text-gray-700' : 'border-error-200 bg-error-50 text-error-700'}`}>
                  {access.manager ? (
                    <>
                      <Avatar name={access.manager.name} size="sm" />
                      <span className="truncate">{access.manager.name}</span>
                      <span className="font-mono text-theme-xs text-gray-400">{access.manager.employeeId}</span>
                    </>
                  ) : (
                    'No reporting manager'
                  )}
                </div>
              </Field>
            </div>
          </Section>

          {/* 2. Request For */}
          <Section num="2" title="Request For" note="yourself, or a colleague of your branch">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Employee" req>
                <select className={INPUT} value={forId} onChange={(e) => setForId(e.target.value)}>
                  <option value="self">— Self —</option>
                  {forMissing && <option value={forId}>{record?.requester_name || 'Selected employee'}</option>}
                  {colleagues.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                      {c.employee_id ? ` (${c.employee_id})` : ''}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            {forId !== 'self' && (
              <div className="mt-4 flex flex-col gap-4 rounded-2xl border border-brand-100 bg-brand-25 p-4 sm:flex-row sm:items-center">
                <div className="flex items-center gap-3 sm:w-56">
                  <Avatar name={colleague?.name || record?.requester_name} />
                  <div className="min-w-0">
                    <p className="truncate text-theme-sm font-semibold text-gray-800">{colleague?.name || record?.requester_name}</p>
                    <p className="font-mono text-theme-xs text-gray-400">{colleague?.employee_id || record?.requester_userid}</p>
                  </div>
                </div>
                <div className="grid flex-1 grid-cols-3 gap-4">
                  <Info label="Designation" value={colleague?.designation ?? record?.requester_designation} />
                  <Info label="Department" value={colleague?.department ?? record?.requester_department} />
                  <Info label="Grade" value={colleague?.grade ?? record?.requester_grade} />
                </div>
              </div>
            )}
          </Section>

          {/* 3. Peripherals */}
          <Section num="3" title="Peripherals Requested">
            <Field label="Justification" req className="mb-5">
              <textarea className={AREA} value={justification} maxLength={1000} onChange={(e) => setJustification(e.target.value)} placeholder="Explain why this peripheral is needed…" />
              <p className="mt-1 text-right text-[11px] text-gray-400">{justification.length}/1000</p>
            </Field>

            <div className="overflow-hidden rounded-2xl border border-gray-200">
              <div className="custom-scrollbar overflow-x-auto">
                <table className="w-full min-w-[620px] text-left">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="w-12 px-4 py-3 text-theme-xs font-medium text-gray-500">#</th>
                      <th className="px-3 py-3 text-theme-xs font-medium text-gray-500">
                        Peripheral Type <span className="text-error-500">*</span>
                      </th>
                      <th className="w-36 px-3 py-3 text-theme-xs font-medium text-gray-500">
                        Qty <span className="text-error-500">*</span>
                      </th>
                      <th className="px-3 py-3 text-theme-xs font-medium text-gray-500">Specification / Model</th>
                      <th className="w-12" />
                    </tr>
                  </thead>
                  <tbody>
                    {items.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-theme-sm text-gray-400">No items yet. Add one below.</td>
                      </tr>
                    )}
                    {items.map((r, i) => (
                      <tr key={i} className="border-t border-gray-100 transition-colors hover:bg-gray-50/60">
                        <td className="px-4 py-2.5">
                          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gray-100 text-theme-xs font-semibold text-gray-600">{i + 1}</span>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="relative">
                            <span className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-base" aria-hidden="true">{PERIPH_ICON[r.type] || '📦'}</span>
                            <select className={`${CELL} pl-9`} value={r.type} onChange={(e) => setItem(i, 'type', e.target.value)} aria-label={`Peripheral type, row ${i + 1}`}>
                              {PERIPH_TYPES.map((t) => (
                                <option key={t}>{t}</option>
                              ))}
                            </select>
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex h-10 items-center overflow-hidden rounded-lg border border-gray-200 bg-white">
                            <button type="button" onClick={() => bumpQty(i, -1)} className="h-full w-9 text-gray-500 hover:bg-gray-100" aria-label="Decrease quantity">−</button>
                            <input
                              type="number"
                              min={1}
                              max={99}
                              value={r.qty}
                              onChange={(e) => setItem(i, 'qty', e.target.value)}
                              aria-label={`Quantity, row ${i + 1}`}
                              className="h-full w-full min-w-0 border-x border-gray-200 text-center text-theme-sm font-semibold text-gray-800 focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                            />
                            <button type="button" onClick={() => bumpQty(i, 1)} className="h-full w-9 text-gray-500 hover:bg-gray-100" aria-label="Increase quantity">+</button>
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <input className={CELL} value={r.spec} maxLength={200} onChange={(e) => setItem(i, 'spec', e.target.value)} placeholder="Optional, e.g. i5, 16 GB RAM" />
                        </td>
                        <td className="px-2 py-2.5">
                          <button
                            type="button"
                            onClick={() => setItems((rows) => rows.filter((_, j) => j !== i))}
                            aria-label={`Remove row ${i + 1}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 transition hover:bg-error-50 hover:text-error-500"
                          >
                            ✕
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-wrap items-center gap-2 border-t border-gray-100 bg-gray-50/60 px-4 py-3">
                <button type="button" onClick={() => addRow('Laptop')} className="rounded-lg border border-brand-200 bg-white px-3 py-1.5 text-theme-xs font-semibold text-brand-600 shadow-theme-xs hover:bg-brand-50">
                  + Add Item
                </button>
                <span className="ml-1 text-theme-xs text-gray-400">Quick add:</span>
                {QUICK_ADD.map((t) => (
                  <button key={t} type="button" onClick={() => addRow(t)} className="inline-flex items-center gap-1 rounded-full border border-gray-200 bg-white px-2.5 py-1 text-theme-xs text-gray-600 hover:border-brand-200 hover:text-brand-600">
                    <span aria-hidden="true">{PERIPH_ICON[t]}</span>
                    {t}
                  </button>
                ))}
              </div>
            </div>
          </Section>

          {/* 4. Documents */}
          <Section num="4" title="Supporting Documents" note="optional">
            <FileDrop files={docs} onChange={setDocs} onReject={(m) => notify(m, 'error')} />
          </Section>

        {/* Actions */}
        <div className="flex flex-col-reverse gap-2 rounded-2xl border border-gray-200 bg-white px-5 py-4 shadow-theme-xs sm:flex-row sm:items-center sm:justify-end sm:px-6">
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
