import { createContext, useContext, useRef } from 'react';
import { pillTone } from './lib/constants.js';

// Small building blocks of the Customer Requisition screens.

// True inside a form opened view-only: file pickers then only show their files.
export const ReadOnly = createContext(false);

// Text typed in a text box or text area is turned to upper case (not email,
// number or date fields), as the HTML does.
export const up = (v) => String(v ?? '').toUpperCase();

export const FIELD =
  'h-10 w-full rounded-lg border bg-white px-3 text-theme-sm text-gray-800 shadow-theme-xs placeholder:text-gray-400 focus:outline-none focus:ring-3 disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500';
export const FIELD_OK = 'border-gray-300 focus:border-brand-300 focus:ring-brand-500/10';
export const FIELD_ERR = 'border-error-400 focus:border-error-300 focus:ring-error-500/10';
export const AREA = 'w-full rounded-lg border bg-white px-3 py-2 text-theme-sm text-gray-800 shadow-theme-xs placeholder:text-gray-400 focus:outline-none focus:ring-3 disabled:bg-gray-50';
export const CELL = 'h-9 w-full min-w-[90px] rounded-md border border-gray-300 bg-white px-2 text-theme-sm text-gray-800 placeholder:text-gray-400 focus:border-brand-300 focus:outline-none focus:ring-2 focus:ring-brand-500/10';

const TONE = {
  draft: 'border-gray-300 bg-gray-50 text-gray-600',
  new: 'border-brand-200 bg-brand-50 text-brand-700',
  approved: 'border-success-200 bg-success-50 text-success-700',
  dis: 'border-error-200 bg-error-50 text-error-700',
  sent: 'border-warning-200 bg-warning-50 text-warning-700',
  cert: 'border-purple-200 bg-purple-50 text-purple-700',
};

// `label` shows other words for the same status (the colour still follows the status).
export function Pill({ status, label }) {
  return <span className={`inline-block whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium ${TONE[pillTone(status)]}`}>{label || status || 'Draft'}</span>;
}

// Required marker. `tone` colours it by who needs the field: both, customer, vendor.
export function Req({ show = true }) {
  if (!show) return null;
  return <span className="ml-0.5 text-error-500">*</span>;
}

// One numbered card of the form.
export function Card({ num, title, note, noteTone = 'muted', action, children, id }) {
  return (
    <section id={id} className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
      <div className="flex items-center justify-between gap-3 border-b border-gray-100 bg-gray-50/60 px-5 py-3">
        <h3 className="flex flex-wrap items-center gap-2 text-theme-sm font-semibold text-gray-800">
          {num && <span className="flex h-6 min-w-6 items-center justify-center rounded-md bg-brand-500 px-1.5 text-[11px] font-bold text-white">{num}</span>}
          {title}
          {note && <span className={`text-[11px] font-normal ${noteTone === 'success' ? 'text-success-600' : 'text-gray-400'}`}>{note}</span>}
        </h3>
        {action}
      </div>
      <div className="px-5 py-4">{children}</div>
    </section>
  );
}

export function AddButton({ children, onClick }) {
  return (
    <button type="button" onClick={onClick} className="rounded-lg border border-brand-200 bg-brand-25 px-3 py-1.5 text-theme-xs font-semibold text-brand-600 hover:bg-brand-50">
      {children}
    </button>
  );
}

// Label + control + hint/error, as one grid cell.
export function Field({ label, req, hint, error, errorText = 'Required', className = '', children }) {
  return (
    <div className={className}>
      <label className="mb-1 block text-theme-xs font-medium uppercase tracking-wide text-gray-500">
        {label}
        {req !== undefined && <Req show={req} />}
      </label>
      {children}
      {hint && !error && <p className="mt-1 text-[11px] text-gray-400">{hint}</p>}
      {error && <p className="mt-1 text-[11px] text-error-500">{errorText}</p>}
    </div>
  );
}

export function RadioRow({ name, value, options, onChange, disabled = false }) {
  return (
    <div className="flex h-10 items-center gap-5">
      {options.map((o) => (
        <label key={o} className="flex cursor-pointer items-center gap-1.5 text-theme-sm text-gray-700">
          <input type="radio" name={name} value={o} checked={value === o} disabled={disabled} onChange={() => onChange(o)} className="accent-brand-500" />
          {o}
        </label>
      ))}
    </div>
  );
}

export function Check({ label, checked, onChange, disabled = false }) {
  return (
    <label className="flex cursor-pointer items-center gap-1.5 text-theme-sm text-gray-700">
      <input type="checkbox" checked={Boolean(checked)} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 accent-brand-500" />
      {label}
    </label>
  );
}

// A repeating table: one row per item, inputs described by `cols`.
// cols: [{ key, head, placeholder, type, maxLength, width, render }]
export function DynTable({ cols, rows, onChange, onRemove, emptyText }) {
  return (
    <div className="custom-scrollbar overflow-x-auto">
      <table className="w-full text-left">
        <thead>
          <tr className="border-b border-gray-100">
            <th className="w-8 px-2 py-2 text-[11px] font-semibold uppercase text-gray-400">#</th>
            {cols.map((c) => (
              <th key={c.key} className="px-2 py-2 text-[11px] font-semibold uppercase text-gray-400">{c.head}</th>
            ))}
            <th className="w-8" />
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && emptyText && (
            <tr>
              <td colSpan={cols.length + 2} className="px-2 py-3 text-theme-xs text-gray-400">{emptyText}</td>
            </tr>
          )}
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-gray-50 last:border-0">
              <td className="px-2 py-1.5 text-theme-xs text-gray-500">{i + 1}</td>
              {cols.map((c) => (
                <td key={c.key} className="px-1.5 py-1.5" style={c.width ? { width: c.width } : undefined}>
                  {c.render ? (
                    c.render(r, i)
                  ) : (
                    <input
                      type={c.type || 'text'}
                      className={CELL}
                      placeholder={c.placeholder}
                      maxLength={c.maxLength}
                      min={c.min}
                      max={c.max}
                      value={r[c.key] ?? ''}
                      onChange={(e) => onChange(i, c.key, c.type === 'number' ? e.target.value : up(e.target.value))}
                    />
                  )}
                </td>
              ))}
              <td className="px-1 py-1.5">
                <button type="button" onClick={() => onRemove(i)} aria-label={`Remove row ${i + 1}`} className="rounded-md px-2 py-1 text-theme-sm text-error-500 hover:bg-error-50">
                  ✕
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = (e) => resolve(e.target.result);
    r.onerror = () => reject(new Error('Could not read the file.'));
    r.readAsDataURL(file);
  });
}

// A base64 data URL -> a blob URL the browser opens reliably.
export function dataUrlToBlobUrl(b64) {
  try {
    const [head, body] = b64.split(',');
    const mime = head.match(/:(.*?);/)[1];
    const bin = atob(body);
    const u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) u8[i] = bin.charCodeAt(i);
    return URL.createObjectURL(new Blob([u8], { type: mime }));
  } catch {
    return b64;
  }
}

// Opens a stored file in a new tab. The blob link is made on click only, so large files are not copied on every render.
export function openDataUrl(b64) {
  const url = dataUrlToBlobUrl(b64);
  window.open(url, '_blank', 'noopener');
  if (url.startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(url), 60000);
}

// Image / PDF picker that keeps the file as a base64 data URL (stored in the row, as the HTML does).
// value: { b64, name }. maxBytes rejects bigger files through onReject.
export function ImagePicker({ title, hint = 'JPG, PNG or PDF', icon = '📄', value, onChange, disabled: off = false, compact = false, maxBytes, onReject }) {
  const ref = useRef(null);
  const readOnly = useContext(ReadOnly);
  const disabled = off || readOnly;
  const has = Boolean(value?.b64);
  async function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (maxBytes && file.size > maxBytes) {
      onReject?.(`File too large. Max ${Math.round(maxBytes / (1024 * 1024))} MB.`);
      return;
    }
    onChange({ b64: await readAsDataUrl(file), name: file.name });
  }
  return (
    <div>
      <button
        type="button"
        disabled={disabled}
        onClick={() => ref.current?.click()}
        className={`flex w-full items-center gap-2.5 rounded-lg border-[1.5px] border-dashed text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
          compact ? 'min-w-[140px] px-2.5 py-1.5' : 'px-3 py-2.5'
        } ${has ? 'border-success-400 bg-success-50/40' : 'border-gray-300 bg-gray-50 hover:border-brand-300 hover:bg-brand-25'}`}
      >
        <span className={compact ? 'text-sm' : 'text-lg'} aria-hidden="true">{icon}</span>
        <span className="min-w-0">
          <span className="block text-theme-xs font-semibold text-gray-700">{title}</span>
          <span className="block text-[11px] text-gray-400">{hint}</span>
        </span>
      </button>
      <input ref={ref} type="file" accept="image/*,.pdf" className="hidden" onChange={pick} />
      {has && (
        <div className="mt-1.5 flex items-center gap-2">
          {value.b64.startsWith('data:image') && <img src={value.b64} alt="" className="h-9 w-9 rounded border border-gray-200 object-cover" />}
          {/* A link, not a button: it must still open inside a disabled (view-only) fieldset. */}
          <a href="#" role="button" onClick={(e) => { e.preventDefault(); openDataUrl(value.b64); }} className="min-w-0 max-w-[180px] truncate text-left text-[11px] text-brand-600 hover:underline">
            {value.name || 'View file'}
          </a>
          {!disabled && (
            <button type="button" onClick={() => onChange({ b64: '', name: '' })} title="Remove" className="px-1 text-theme-sm text-error-500">
              ✕
            </button>
          )}
        </div>
      )}
    </div>
  );
}
