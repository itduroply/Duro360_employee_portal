import { useEffect, useMemo, useRef, useState } from 'react';
import Button from '../../components/common/Button.jsx';
import { PERIPH_ICON, PERIPH_TYPES, today } from './lib/constants.js';
import { saveRequisition } from './api/itrApi.js';
import { Avatar, FileDrop } from './ui.jsx';

const blankRow = (type = 'Laptop') => ({ type, other: '', qty: 1, spec: '' });
// "Other" is saved with the name the person typed as its type, so the list,
// detail and print show that name. A saved type not in the list opens as Other.
const toRow = (p) => (PERIPH_TYPES.includes(p.type) ? { type: p.type, other: '', qty: p.qty, spec: p.spec || '' } : { type: 'Other', other: p.type || '', qty: p.qty, spec: p.spec || '' });
const typeOf = (r) => (r.type === 'Other' ? r.other.trim() : r.type);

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

// Peripherals Requested: a dropdown with a tick box per item. Ticked items
// show below it with a quantity, and "Other" with a box for its name.
function ItemPicker({ items, onChange }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => box.current && !box.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const has = (t) => items.some((r) => r.type === t);
  const toggle = (t) => onChange(has(t) ? items.filter((r) => r.type !== t) : [...items, blankRow(t)]);
  const update = (i, patch) => onChange(items.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const bump = (i, d) => update(i, { qty: Math.min(99, Math.max(1, (Number(items[i].qty) || 1) + d)) });
  const summary = items.map((r) => (r.type === 'Other' ? r.other.trim() || 'Other' : r.type)).join(', ');

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={`${INPUT} flex items-center justify-between gap-2 text-left ${open ? 'border-brand-300 bg-white ring-4 ring-brand-500/10' : ''}`}
      >
        <span className={`truncate ${items.length ? 'text-gray-800' : 'text-gray-400'}`}>{items.length ? summary : 'Select items'}</span>
        <svg viewBox="0 0 20 20" className={`h-4 w-4 shrink-0 text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <path d="m5 7.5 5 5 5-5" />
        </svg>
      </button>

      {open && (
        <ul className="custom-scrollbar absolute z-30 mt-2 max-h-72 w-full overflow-y-auto rounded-2xl border border-gray-200 bg-white py-1 shadow-2xl">
          {PERIPH_TYPES.map((t) => {
            const on = has(t);
            return (
              <li key={t}>
                <button type="button" onClick={() => toggle(t)} className={`flex w-full items-center gap-3 px-3.5 py-2 text-left text-theme-sm hover:bg-gray-50 ${on ? 'bg-brand-25' : ''}`}>
                  <span className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-md border text-[11px] ${on ? 'border-brand-500 bg-brand-500 text-white' : 'border-gray-300 text-transparent'}`}>✓</span>
                  <span aria-hidden="true">{PERIPH_ICON[t]}</span>
                  <span className="flex-1 text-gray-800">{t}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {items.length > 0 && (
        <ul className="mt-2 space-y-1.5">
          {items.map((r, i) => (
            <li key={`${r.type}-${i}`} className="rounded-xl border border-gray-100 bg-gray-50/60 px-2.5 py-1.5">
              <div className="flex items-center gap-2">
                <span aria-hidden="true">{PERIPH_ICON[r.type] || '📦'}</span>
                <span className="min-w-0 flex-1 truncate text-theme-sm text-gray-700">{r.type}</span>
                <div className="flex h-7 items-center rounded-full border border-gray-200 bg-white">
                  <button type="button" onClick={() => bump(i, -1)} className="h-full w-7 rounded-l-full text-gray-500 hover:bg-gray-100" aria-label={`Fewer ${r.type}`}>−</button>
                  <input
                    type="number"
                    min={1}
                    max={99}
                    value={r.qty}
                    onChange={(e) => update(i, { qty: e.target.value })}
                    aria-label={`Quantity of ${r.type}`}
                    className="h-full w-7 min-w-0 bg-transparent text-center text-theme-xs font-semibold text-gray-800 focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                  />
                  <button type="button" onClick={() => bump(i, 1)} className="h-full w-7 rounded-r-full text-gray-500 hover:bg-gray-100" aria-label={`More ${r.type}`}>+</button>
                </div>
                <button type="button" onClick={() => onChange(items.filter((_, j) => j !== i))} className="flex h-7 w-7 items-center justify-center rounded-full text-gray-400 hover:bg-error-50 hover:text-error-500" aria-label={`Remove ${r.type}`}>✕</button>
              </div>
              {r.type === 'Other' && (
                <input
                  autoFocus
                  className={`${INPUT} mt-1.5 h-9 bg-white ${r.other.trim() ? '' : 'border-warning-300'}`}
                  value={r.other}
                  maxLength={60}
                  onChange={(e) => update(i, { other: e.target.value })}
                  placeholder="Write the item name"
                  aria-label="Item name for Other"
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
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
  const [items, setItems] = useState(() => (record?.peripherals?.length ? record.peripherals.map(toRow) : []));
  const [docs, setDocs] = useState(record?.attachments || []);
  const [saving, setSaving] = useState('');

  const wasSubmitted = record?.status === 'Submitted';
  const colleague = useMemo(() => colleagues.find((c) => c.id === forId) || null, [colleagues, forId]);
  // A colleague picked earlier who is no longer in the list (moved branch) still shows from the record.
  const forMissing = forId !== 'self' && !colleague;


  async function save(status) {
    const rows = items.filter((r) => r.type);
    if (rows.some((r) => r.type === 'Other' && !r.other.trim())) return notify('Write the item name for "Other".', 'error');
    if (status === 'Submitted') {
      if (!justification.trim()) return notify('Please enter remarks.', 'error');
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
          peripherals: rows.map((r) => ({ type: typeOf(r), qty: Number(r.qty), spec: r.spec.trim() })),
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
    <div className="mx-auto max-w-7xl animate-fade-in-up pb-4">
      {/* Header */}
      <div className="mb-6">
        <button type="button" onClick={onBack} className="mb-3 inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-theme-xs font-medium text-gray-500 transition hover:bg-gray-100 hover:text-gray-700">
          ← IT Peripherals
        </button>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-title-sm font-semibold text-gray-800">{record ? 'Edit Requisition' : 'New Requisition'}</h1>
          {record?.req_number && <span className="rounded-full bg-gray-100 px-3 py-1 font-mono text-theme-xs font-medium text-gray-600">{record.req_number}</span>}
        </div>
             </div>

      {wasSubmitted && (
        <div className="mb-5 rounded-2xl bg-warning-50 px-5 py-4 text-theme-sm leading-6 text-warning-800">
          This requisition is already submitted. If you save it, the approval starts again: <b>Save as Draft</b> takes it back from your manager, and <b>Submit</b> sends it again.
        </div>
      )}

      <div className="flex flex-col gap-5">
        {/* 1. Requestor */}
        <FormSection num="1" title="Requestor">
          <div className="rounded-2xl bg-gray-50/80 p-4 sm:p-5">
            <Person name={me.name} code={me.employeeId} size="lg" />
            <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-gray-100 pt-4 md:grid-cols-4">
              <Fact label="Designation" value={me.designation} />
              <Fact label="Department" value={me.department} />
              <Fact label="Grade" value={me.grade} />
              <Fact label="Branch / Location" value={me.branch} />
            </div>
          </div>

          <div className="mt-5 grid gap-x-6 gap-y-5 sm:grid-cols-2 md:grid-cols-4">
            <div>
              <Label htmlFor="itr-date" req>Date</Label>
              <input id="itr-date" type="date" className={INPUT} value={reqDate} onChange={(e) => setReqDate(e.target.value)} />
            </div>
            <div>
              <Label>Approving manager</Label>
              {access.manager ? (
                <div className="flex h-11 items-center gap-2.5 rounded-xl bg-gray-50/80 px-3.5">
                  <Avatar name={access.manager.name} size="sm" />
                  <span className="min-w-0 truncate text-theme-sm font-medium text-gray-700" title={access.manager.name}>{access.manager.name}</span>
                  <span className="ml-auto shrink-0 font-mono text-theme-xs text-gray-400">{access.manager.employeeId}</span>
                </div>
              ) : (
                <div className="flex h-11 items-center rounded-xl bg-error-50 px-3.5 text-theme-sm font-medium text-error-700">No reporting manager</div>
              )}
              {/* <p className="mt-1.5 text-theme-xs text-gray-400">
                {access.manager ? 'Your reporting manager approves first, then the IT Head.' : 'Not set on your profile. You can save a draft, but not submit.'}
              </p> */}
            </div>
          </div>
        </FormSection>

        {/* 2. Request For, Peripherals and Documents: three fields in one row; Remarks below */}
        <FormSection num="2" title="Request Details">
          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
            <div>
              <Label htmlFor="itr-for" req>Request For</Label>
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
              {forId !== 'self' && (
                <p className="mt-1.5 truncate text-theme-xs text-gray-500">
                  {[colleague?.designation ?? record?.requester_designation, colleague?.department ?? record?.requester_department, colleague?.grade ?? record?.requester_grade].filter(Boolean).join(' · ')}
                </p>
              )}
            </div>

            <div>
              <Label req>Peripherals Requested</Label>
              <ItemPicker items={items} onChange={setItems} />
            </div>

            <div>
              <Label>Supporting Documents <span className="font-normal text-gray-400">(optional)</span></Label>
              <FileDrop compact files={docs} onChange={setDocs} onReject={(m) => notify(m, 'error')} />
            </div>
          </div>

          <div className="mt-5">
            <Label htmlFor="itr-remarks" req>Remarks</Label>
            <textarea id="itr-remarks" className={`${AREA} min-h-[90px]`} value={justification} maxLength={1000} onChange={(e) => setJustification(e.target.value)} placeholder="Why is this needed? Add any other details." />
            <p className="mt-1 text-right text-theme-xs text-gray-400">{justification.length}/1000</p>
          </div>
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
