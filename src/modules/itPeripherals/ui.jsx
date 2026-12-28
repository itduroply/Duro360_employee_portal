import { useCallback, useRef, useState } from 'react';
import {
  FILE_ACCEPT, MAX_FILE_BYTES, MAX_FILES, PERIPH_ICON, STATUS_DOT, STATUS_SHORT, STATUS_TONE, STEPS,
  fileIcon, formatSize, progressOf,
} from './lib/constants.js';

// Building blocks of the IT Peripherals screens. Colours come from the portal theme tokens only.

export const INPUT =
  'h-11 w-full rounded-xl border border-gray-200 bg-white px-3.5 text-theme-sm text-gray-800 shadow-theme-xs transition placeholder:text-gray-400 focus:border-brand-300 focus:outline-none focus:ring-3 focus:ring-brand-500/10 disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500';
export const AREA =
  'min-h-[96px] w-full resize-y rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-theme-sm text-gray-800 shadow-theme-xs transition placeholder:text-gray-400 focus:border-brand-300 focus:outline-none focus:ring-3 focus:ring-brand-500/10';
export const CELL =
  'h-10 w-full rounded-lg border border-gray-200 bg-white px-2.5 text-theme-sm text-gray-800 transition placeholder:text-gray-400 focus:border-brand-300 focus:outline-none focus:ring-2 focus:ring-brand-500/10';

export function StatusPill({ status, short = false }) {
  const s = status || 'Draft';
  return (
    <span
      title={s}
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-theme-xs font-medium ${STATUS_TONE[s] || STATUS_TONE.Draft}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT[s] || STATUS_DOT.Draft}`} aria-hidden="true" />
      {short ? STATUS_SHORT[s] || s : s}
    </span>
  );
}

export function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

export function Avatar({ name, size = 'md' }) {
  const dims = size === 'sm' ? 'h-7 w-7 text-[10px]' : size === 'lg' ? 'h-12 w-12 text-sm' : 'h-9 w-9 text-theme-xs';
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-brand-600 font-semibold text-white ring-2 ring-white ${dims}`}>
      {initials(name)}
    </span>
  );
}

// "Requestor" with "for <colleague>" under it when raised for someone else.
export function PersonCell({ raisedBy, raisedById, requestFor, requestForId }) {
  const self = !raisedBy || raisedBy === requestFor;
  return (
    <div className="flex items-center gap-3">
      <Avatar name={requestFor || raisedBy} />
      <div className="min-w-0">
        <p className="truncate text-theme-sm font-medium text-gray-800">{requestFor || raisedBy || '—'}</p>
        <p className="truncate text-theme-xs text-gray-400">
          {self ? requestForId || raisedById || '' : <>by {raisedBy}</>}
        </p>
      </div>
    </div>
  );
}

export function PeriphChips({ items, max = 2 }) {
  const list = Array.isArray(items) ? items : [];
  if (!list.length) return <span className="text-theme-xs text-gray-400">—</span>;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {list.slice(0, max).map((p, i) => (
        <span key={i} className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-gray-50 px-2 py-0.5 text-theme-xs text-gray-700">
          <span aria-hidden="true">{PERIPH_ICON[p.type] || '📦'}</span>
          <span className="font-semibold text-gray-800">{p.qty}×</span>
          {p.type}
        </span>
      ))}
      {list.length > max && (
        <span className="rounded-lg bg-gray-100 px-2 py-0.5 text-theme-xs font-medium text-gray-500" title={list.slice(max).map((p) => `${p.qty}× ${p.type}`).join(', ')}>
          +{list.length - max}
        </span>
      )}
    </div>
  );
}

// Four small segments: Raised, Manager, IT Head, Issued.
export function StepBar({ record }) {
  const { done, failedAt } = progressOf(record);
  return (
    <div className="flex items-center gap-1" title={STEPS.map((s, i) => `${s}: ${i === failedAt ? 'rejected' : i < done ? 'done' : 'waiting'}`).join(' · ')}>
      {STEPS.map((s, i) => (
        <span
          key={s}
          className={`h-1.5 w-6 rounded-full ${i === failedAt ? 'bg-error-500' : i < done ? 'bg-success-500' : i === done && record?.status !== 'Draft' ? 'animate-pulse bg-warning-300' : 'bg-gray-200'}`}
        />
      ))}
    </div>
  );
}

// One card of the form or detail page, with a numbered badge.
export function Section({ num, title, note, action, children, className = '' }) {
  return (
    <section className={`overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-theme-xs ${className}`}>
      <div className="flex items-center justify-between gap-3 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white px-5 py-3.5 sm:px-6">
        <h3 className="flex flex-wrap items-center gap-2.5 text-theme-sm font-semibold text-gray-800">
          {num && <span className="flex h-6 min-w-6 items-center justify-center rounded-lg bg-brand-500 px-1.5 text-[11px] font-bold text-white shadow-theme-xs">{num}</span>}
          {title}
          {note && <span className="text-theme-xs font-normal text-gray-400">{note}</span>}
        </h3>
        {action}
      </div>
      <div className="px-5 py-5 sm:px-6">{children}</div>
    </section>
  );
}

export function Field({ label, req, hint, className = '', children }) {
  return (
    <div className={className}>
      <label className="mb-1.5 block text-theme-xs font-medium text-gray-600">
        {label}
        {req && <span className="ml-0.5 text-error-500">*</span>}
      </label>
      {children}
      {hint && <p className="mt-1 text-[11px] text-gray-400">{hint}</p>}
    </div>
  );
}

// A read-only value with its label.
export function Info({ label, value, mono = false, className = '' }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <p className="text-[11px] font-medium uppercase tracking-wide text-gray-400">{label}</p>
      <p className={`mt-0.5 truncate text-theme-sm text-gray-800 ${mono ? 'font-mono' : ''}`} title={String(value ?? '')}>
        {value || '—'}
      </p>
    </div>
  );
}

function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = (e) => resolve(e.target.result);
    r.onerror = () => reject(new Error('Could not read the file.'));
    r.readAsDataURL(file);
  });
}

// Opens a stored base64 file in a new tab.
export function openDoc(b64) {
  try {
    const [head, body] = b64.split(',');
    const mime = head.match(/:(.*?);/)[1];
    const bin = atob(body);
    const u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) u8[i] = bin.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([u8], { type: mime }));
    window.open(url, '_blank', 'noopener');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch {
    window.open(b64, '_blank', 'noopener');
  }
}

// Drop zone + list of attached files. files: [{ name, size, b64, stage? }]
// compact: a field-height button, for a form row of fields.
export function FileDrop({ files, onChange, onReject, title = 'Click or drop files to attach', hint = 'PDF, Word, Excel, images · up to 5 MB each', compact = false }) {
  const ref = useRef(null);
  const [over, setOver] = useState(false);

  const add = useCallback(
    async (list) => {
      const picked = Array.from(list || []);
      if (!picked.length) return;
      if (files.length + picked.length > MAX_FILES) return onReject?.(`Attach at most ${MAX_FILES} files.`);
      const big = picked.find((f) => f.size > MAX_FILE_BYTES);
      if (big) return onReject?.(`${big.name} is larger than 5 MB.`);
      const read = await Promise.all(picked.map(async (f) => ({ name: f.name, size: formatSize(f.size), b64: await readAsDataUrl(f) })));
      onChange([...files, ...read]);
    },
    [files, onChange, onReject]
  );

  return (
    <div>
      <button
        type="button"
        onClick={() => ref.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          add(e.dataTransfer.files);
        }}
        className={`flex w-full items-center text-left transition ${
          compact ? 'h-11 gap-2.5 rounded-xl border border-dashed px-3.5' : 'gap-4 rounded-2xl border-2 border-dashed px-5 py-4'
        } ${over ? 'border-brand-400 bg-brand-50' : 'border-gray-200 bg-gray-50/70 hover:border-brand-300 hover:bg-brand-25'}`}
      >
        {compact ? (
          <>
            <span className="text-base" aria-hidden="true">📎</span>
            <span className="truncate text-theme-sm text-gray-500">{files.length ? `${files.length} file${files.length === 1 ? '' : 's'} attached · add more` : 'Attach files'}</span>
          </>
        ) : (
          <>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-xl shadow-theme-xs" aria-hidden="true">📎</span>
            <span>
              <span className="block text-theme-sm font-semibold text-gray-700">{title}</span>
              <span className="block text-theme-xs text-gray-400">{hint}</span>
            </span>
          </>
        )}
      </button>
      {compact && <p className="mt-1.5 text-theme-xs text-gray-400">{hint}</p>}
      <input
        ref={ref}
        type="file"
        multiple
        accept={FILE_ACCEPT}
        className="hidden"
        onChange={(e) => {
          add(e.target.files);
          e.target.value = '';
        }}
      />
      <FileList files={files} onRemove={(i) => onChange(files.filter((_, j) => j !== i))} oneColumn={compact} />
    </div>
  );
}

export function FileList({ files, onRemove, oneColumn = false }) {
  if (!files?.length) return null;
  return (
    <ul className={`mt-3 grid gap-2 ${oneColumn ? '' : 'sm:grid-cols-2'}`}>
      {files.map((f, i) => (
        <li key={`${f.name}-${i}`} className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white px-3 py-2 shadow-theme-xs">
          <span className="text-lg" aria-hidden="true">{fileIcon(f.name)}</span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-theme-xs font-medium text-gray-700" title={f.name}>{f.name}</p>
            <p className="text-[11px] text-gray-400">{[f.stage, f.size].filter(Boolean).join(' · ')}</p>
          </div>
          <button type="button" onClick={() => openDoc(f.b64)} className="rounded-lg px-2 py-1 text-theme-xs font-medium text-brand-600 hover:bg-brand-50">
            View
          </button>
          {onRemove && (
            <button type="button" onClick={() => onRemove(i)} aria-label={`Remove ${f.name}`} className="rounded-lg px-2 py-1 text-theme-sm text-error-500 hover:bg-error-50">
              ✕
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

// Toasts in the bottom right corner.
const TOAST_STYLE = {
  success: { mark: '✓', ring: 'bg-success-50 text-success-600' },
  error: { mark: '✕', ring: 'bg-error-50 text-error-600' },
  info: { mark: 'i', ring: 'bg-brand-50 text-brand-600' },
};

export function useToasts() {
  const [toasts, setToasts] = useState([]);
  const notify = useCallback((title, type = 'info', sub = '') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, title, type, sub }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), type === 'error' ? 6000 : 4500);
  }, []);
  const stack = (
    <div className="fixed bottom-5 right-5 z-[100000] flex w-[340px] max-w-[calc(100vw-2.5rem)] flex-col gap-2">
      {toasts.map((t) => {
        const s = TOAST_STYLE[t.type] || TOAST_STYLE.info;
        return (
          <div key={t.id} className="flex animate-fade-in-up items-start gap-3 rounded-2xl border border-gray-200 bg-white px-4 py-3 shadow-theme-lg">
            <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-theme-xs font-bold ${s.ring}`}>{s.mark}</span>
            <div className="min-w-0 flex-1">
              <p className="text-theme-sm font-semibold text-gray-800">{t.title}</p>
              {t.sub && <p className="mt-0.5 text-theme-xs text-gray-500">{t.sub}</p>}
            </div>
            <button type="button" onClick={() => setToasts((all) => all.filter((x) => x.id !== t.id))} className="text-gray-400 hover:text-gray-600" aria-label="Close">
              ✕
            </button>
          </div>
        );
      })}
    </div>
  );
  return { notify, stack };
}
