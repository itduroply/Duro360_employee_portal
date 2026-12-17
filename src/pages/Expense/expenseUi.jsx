import { useCallback, useEffect, useState } from 'react';
import { useLiveRefresh } from '../../lib/liveRefresh.js';
import { LABEL, INPUT, INPUT_OK, INPUT_ERROR } from '../../components/common/formStyles.js';
import Select from '../../components/common/Select.jsx';
import { CITIES } from '../../utils/expensePolicy.js';

export const BOX = 'rounded-2xl border border-gray-200 bg-white p-5 shadow-theme-sm sm:p-6';

export function Field({ label, error, hint, children, className = '' }) {
  return (
    <div className={className}>
      {label && <span className={LABEL}>{label}</span>}
      {children}
      {hint && !error && <p className="mt-1.5 text-theme-xs text-gray-500">{hint}</p>}
      {error && <p className="mt-1.5 text-theme-xs text-error-500">{error}</p>}
    </div>
  );
}

export function Input({ invalid, className = '', ...props }) {
  return <input className={`${INPUT} ${invalid ? INPUT_ERROR : INPUT_OK} ${className}`} {...props} />;
}

export function TextArea({ className = '', ...props }) {
  return <textarea className={`w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-800 shadow-theme-xs focus:border-brand-300 focus:outline-none focus:ring-3 focus:ring-brand-500/10 ${className}`} rows={3} {...props} />;
}

export function CitySelect({ value, onChange, ...props }) {
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)} {...props}>
      <option value="">Select city</option>
      {CITIES.map((c) => (
        <option key={c.name} value={c.name}>{c.name} (cat. {c.cat})</option>
      ))}
    </Select>
  );
}

export const ISSUE_TONE = {
  block: 'border-error-200 bg-error-50 text-error-700',
  exception: 'border-warning-200 bg-warning-50 text-warning-700',
  variance: 'border-warning-200 bg-warning-50 text-warning-700',
  flag: 'border-blue-light-200 bg-blue-light-50 text-blue-light-700',
};
export const ISSUE_LABEL = { block: 'Blocked', exception: 'Exception', variance: 'Variance', flag: 'Flag' };
export const RESULT_TONE = {
  'Within policy': 'bg-success-50 text-success-700',
  Variance: 'bg-warning-50 text-warning-700',
  Exception: 'bg-warning-50 text-warning-700',
  Blocked: 'bg-error-50 text-error-700',
};

export function ResultPill({ result }) {
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-theme-xs font-medium ${RESULT_TONE[result] || 'bg-gray-100 text-gray-600'}`}>{result}</span>;
}

export function IssueList({ issues }) {
  if (!issues.length) return null;
  return (
    <ul className="flex flex-col gap-2">
      {issues.map((issue, i) => (
        <li key={i} className={`rounded-lg border px-3 py-2 text-theme-sm ${ISSUE_TONE[issue.level]}`}>
          <span className="font-semibold">{ISSUE_LABEL[issue.level]}</span> · {issue.msg} <span className="opacity-60">({issue.rule})</span>
        </li>
      ))}
    </ul>
  );
}

// The route as a short step list, with the current step marked.
export function RouteSteps({ route, stage = 0, done = false }) {
  return (
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-theme-xs">
      {route.map((step, i) => {
        const state = done || i < stage ? 'done' : i === stage ? 'now' : 'next';
        return (
          <li key={step} className="flex items-center gap-2">
            <span className={`rounded-full px-2.5 py-1 font-medium ${state === 'done' ? 'bg-success-50 text-success-700' : state === 'now' ? 'bg-brand-50 text-brand-600' : 'bg-gray-100 text-gray-500'}`}>
              {i + 1}. {step}
            </span>
            {i < route.length - 1 && <span className="text-gray-300" aria-hidden="true">›</span>}
          </li>
        );
      })}
    </ol>
  );
}

export const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');

export const fmtDateTime = (iso) => (iso ? new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');

// Loads data once and again on demand. `fn` should be stable (wrap it in useCallback).
// With `live`, the data loads again quietly when an expense record changes
// (see src/lib/liveRefresh.js).
export function useLoad(fn, enabled = true, { live = false } = {}) {
  const [state, setState] = useState({ data: null, loading: enabled, error: '' });
  const reload = useCallback(async (quiet = false) => {
    if (!quiet) setState((s) => ({ ...s, loading: true, error: '' }));
    try {
      setState({ data: await fn(), loading: false, error: '' });
    } catch (e) {
      // A quiet reload that fails keeps what is on screen.
      if (!quiet) setState({ data: null, loading: false, error: e.message });
    }
  }, [fn]);
  useEffect(() => { if (enabled) reload(); }, [enabled, reload]);
  useLiveRefresh('expense', () => reload(true), { enabled: enabled && live });
  return { ...state, reload };
}

export function Skeleton({ rows = 4 }) {
  return (
    <div className="flex flex-col gap-3 p-5" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-11 animate-pulse rounded-xl bg-gray-100" style={{ animationDelay: `${i * 90}ms` }} />
      ))}
    </div>
  );
}

const STEP_STYLE = {
  approved: { dot: 'bg-success-500 text-white ring-success-100', line: 'bg-success-300', text: 'text-gray-800' },
  pending: { dot: 'bg-brand-500 text-white ring-brand-100', line: 'bg-gray-200', text: 'text-gray-800' },
  returned: { dot: 'bg-warning-500 text-white ring-warning-100', line: 'bg-gray-200', text: 'text-gray-800' },
  rejected: { dot: 'bg-error-500 text-white ring-error-100', line: 'bg-gray-200', text: 'text-gray-800' },
  waiting: { dot: 'bg-white text-gray-400 ring-gray-200 border border-gray-300', line: 'bg-gray-200', text: 'text-gray-400' },
};
const STEP_ICON = {
  approved: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  returned: <path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-2" />,
  rejected: <path d="M6 6l12 12M18 6 6 18" />,
};

// Vertical route: who decided, when, with what comment, and who it is waiting for now.
// A step after the current one shows as "waiting"; the current step is "pending".
export function ApprovalTimeline({ steps = [], stage = 0, status }) {
  if (!steps.length) return null;
  const closed = ['Paid', 'Approved', 'Issued', 'Rejected'].includes(status);
  return (
    <ol className="relative flex flex-col">
      {steps.map((s, i) => {
        const key = s.state === 'pending' && (i > stage || closed) ? 'waiting' : s.state;
        const st = STEP_STYLE[key];
        const last = i === steps.length - 1;
        return (
          <li key={s.id ?? i} className="relative flex gap-3.5 pb-5 last:pb-0">
            {!last && <span className={`absolute left-[13px] top-7 h-[calc(100%-1.75rem)] w-0.5 ${st.line}`} aria-hidden="true" />}
            <span className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-theme-xs font-semibold ring-4 ${st.dot}`}>
              {STEP_ICON[key] ? (
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{STEP_ICON[key]}</svg>
              ) : i + 1}
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <p className={`text-theme-sm font-semibold ${st.text}`}>
                {s.label}
                {key === 'pending' && <span className="ml-2 rounded-full bg-brand-50 px-2 py-0.5 text-theme-xs font-medium text-brand-600">Waiting now</span>}
              </p>
              {s.by && <p className="text-theme-xs text-gray-500">{s.by}{s.at ? ` · ${fmtDateTime(s.at)}` : ''}</p>}
              {s.comment && <p className="mt-1.5 rounded-lg bg-gray-50 px-3 py-2 text-theme-sm text-gray-600">&ldquo;{s.comment}&rdquo;</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

// Horizontal route shown at the top of a claim: one circle per step, joined by a line.
// Same states as ApprovalTimeline; scrolls sideways on a narrow screen.
export function ApprovalStepper({ steps = [], stage = 0, status }) {
  if (!steps.length) return null;
  const closed = ['Paid', 'Approved', 'Issued', 'Rejected'].includes(status);
  return (
    <div className="custom-scrollbar overflow-x-auto rounded-2xl border border-gray-200 bg-white px-4 py-4">
      <ol className="flex min-w-[560px]">
        {steps.map((s, i) => {
          const key = s.state === 'pending' && (i > stage || closed) ? 'waiting' : s.state;
          const st = STEP_STYLE[key];
          const first = i === 0;
          const last = i === steps.length - 1;
          const prevDone = !first && steps[i - 1].state === 'approved';
          return (
            <li key={s.id ?? i} className="relative flex flex-1 flex-col items-center px-1 text-center">
              {!first && <span className={`absolute right-1/2 top-3.5 h-0.5 w-full ${prevDone ? 'bg-success-300' : 'bg-gray-200'}`} aria-hidden="true" />}
              <span className={`relative z-10 flex h-7 w-7 items-center justify-center rounded-full text-theme-xs font-semibold ring-4 ${st.dot}`}>
                {STEP_ICON[key] ? (
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{STEP_ICON[key]}</svg>
                ) : i + 1}
              </span>
              <p className={`mt-2 text-theme-xs font-semibold leading-tight ${st.text}`}>{s.label}</p>
              {key === 'pending' && <span className="mt-1 rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-600">Waiting now</span>}
              {key === 'returned' && <span className="mt-1 rounded-full bg-warning-50 px-2 py-0.5 text-[11px] font-medium text-warning-700">Returned</span>}
              {key === 'rejected' && <span className="mt-1 rounded-full bg-error-50 px-2 py-0.5 text-[11px] font-medium text-error-600">Rejected</span>}
              {s.by && key !== 'waiting' && <p className="mt-1 text-[11px] leading-tight text-gray-500">{s.by}{s.at ? <span className="block text-gray-400">{fmtDateTime(s.at)}</span> : null}</p>}
              {s.comment && <p className="mt-1 line-clamp-2 max-w-[150px] text-[11px] italic leading-tight text-gray-500" title={s.comment}>&ldquo;{s.comment}&rdquo;</p>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

// Small label + value pair used in detail views.
export function Fact({ label, children, className = '' }) {
  return (
    <div className={className}>
      <p className="text-theme-xs font-semibold uppercase tracking-wider text-gray-400">{label}</p>
      <p className="mt-0.5 text-theme-sm font-medium text-gray-800">{children || '—'}</p>
    </div>
  );
}

export function SectionTitle({ children }) {
  return <p className="mb-3 text-theme-xs font-semibold uppercase tracking-wider text-gray-400">{children}</p>;
}


// Segmented pill switch used on the Expense pages. tabs: [{ key, label, count? }].
export function Pills({ tabs, value, onChange }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {tabs.map((t) => (
        <button key={t.key} type="button" onClick={() => onChange(t.key)}
          className={`rounded-full px-3.5 py-1.5 text-theme-sm font-medium transition-all ${value === t.key ? 'bg-brand-500 text-white shadow-theme-xs' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
          {t.label}
          {t.count != null && t.count !== '' && <span className={`ml-1.5 text-theme-xs ${value === t.key ? 'text-white/80' : 'text-gray-400'}`}>{t.count}</span>}
        </button>
      ))}
    </div>
  );
}
