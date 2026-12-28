import { useEffect, useMemo, useRef, useState } from 'react';
import ModulePage, { KpiStrip } from '../../components/ModulePage/ModulePage.jsx';
import EmptyState from '../../components/ModulePage/EmptyState.jsx';
import Alert from '../../components/common/Alert.jsx';
import Button from '../../components/common/Button.jsx';
import Modal from '../../components/common/Modal.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { notificationsApi } from '../../api/notificationsApi.js';
import { formatCount } from '../../utils/format.js';
import { deliveredAt, getSeenBefore } from '../../lib/notificationSeen.js';

const TITLE_MAX = 80;
const MESSAGE_MAX = 500;

const FIELD =
  'w-full rounded-lg border border-gray-300 bg-white px-2.5 text-theme-sm shadow-theme-xs text-gray-800 transition placeholder:text-gray-400 hover:border-gray-400 focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-500/15';

//helpers

function toLocalInput(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function fmtWhen(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

// A Scheduled row whose time has passed has been delivered.
function effectiveStatus(n) {
  if (n.status === 'Scheduled' && n.scheduledAt && new Date(n.scheduledAt) <= new Date()) return 'Sent';
  return n.status;
}

function audienceLabel(n) {
  const who = n.audience === 'EMPLOYEES' ? 'employees' : 'dealers';
  if (n.scope === 'ALL') return `All ${who}`;
  if (n.scope === 'BRANCH') return `${n.branches.length === 1 ? n.branches[0] : `${n.branches.length} branches`} ${who}`;
  return `${n.dealerCodes.length} selected dealer${n.dealerCodes.length === 1 ? '' : 's'}`;
}

// ---------------------------------------------------------------- icons

const Svg = ({ children, className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    {children}
  </svg>
);
const BellIcon = (p) => (
  <Svg {...p}>
    <path d="M6 9.5a6 6 0 0 1 12 0v4l1.8 3H4.2L6 13.5v-4Z" />
    <path d="M9.9 19.5a2.3 2.3 0 0 0 4.2 0" />
  </Svg>
);
const UsersIcon = (p) => (
  <Svg {...p}>
    <circle cx="9" cy="8" r="3.2" />
    <path d="M3 19c.5-3.2 3-5 6-5s5.5 1.8 6 5" />
    <path d="M16 5.2a3 3 0 0 1 0 5.6M18 14.3c1.7.600 2.8 2.1 3 4.7" />
  </Svg>
);
const StoreIcon = (p) => (
  <Svg {...p}>
    <path d="M4 9.5 5.5 4.5h13L20 9.5" />
    <path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0" />
    <path d="M5.5 12.5V20h13v-7.5M10 20v-4.5h4V20" />
  </Svg>
);
const SendIcon = (p) => (
  <Svg {...p}>
    <path d="M21 3 10.5 13.5M21 3l-6.5 18-4-7.5L3 9.5 21 3Z" />
  </Svg>
);
const ClockIcon = (p) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </Svg>
);
const CheckIcon = ({ className = 'h-3.5 w-3.5' }) => (
  <Svg className={className}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </Svg>
);
const XIcon = ({ className = 'h-3.5 w-3.5' }) => (
  <Svg className={className}>
    <path d="M6 6l12 12M18 6 6 18" />
  </Svg>
);
const SearchIcon = (p) => (
  <Svg {...p}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m20 20-4.2-4.2" />
  </Svg>
);
const TrashIcon = (p) => (
  <Svg {...p}>
    <path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7" />
  </Svg>
);

// ---------------------------------------------------------------- pieces

// Searchable dropdown with tick boxes; chosen dealers show as removable chips.
function DealerPicker({ dealers, loading, selected, onChange, noun = 'dealer', placeholder = 'Choose dealers' }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const box = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => box.current && !box.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const byCode = useMemo(() => new Map(dealers.map((d) => [d.code, d])), [dealers]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? dealers.filter((d) => d.name.toLowerCase().includes(q) || d.code.toLowerCase().includes(q)) : dealers;
  }, [dealers, query]);

  const toggle = (code) => onChange(selected.includes(code) ? selected.filter((c) => c !== code) : [...selected, code]);
  const allShownSelected = filtered.length > 0 && filtered.every((d) => selected.includes(d.code));
  const toggleShown = () =>
    onChange(allShownSelected ? selected.filter((c) => !filtered.some((d) => d.code === c)) : [...new Set([...selected, ...filtered.map((d) => d.code)])]);

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`${FIELD} flex h-9 items-center justify-between text-left ${open ? 'border-brand-400 bg-white ring-4 ring-brand-500/10' : ''}`}
      >
        <span className={selected.length ? 'text-gray-800' : 'text-gray-400'}>
          {loading ? 'Loading…' : selected.length ? `${selected.length} ${noun}${selected.length === 1 ? '' : 's'} selected` : placeholder}
        </span>
        <svg viewBox="0 0 20 20" className={`h-4 w-4 text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <path d="m5 7.5 5 5 5-5" />
        </svg>
      </button>

      {open && (
        <div className="absolute z-20 mt-2 w-full overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl">
          <div className="flex items-center gap-2 border-b border-gray-100 px-3.5 py-2.5">
            <SearchIcon className="h-4 w-4 text-gray-400" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${noun}`}
              className="w-full bg-transparent text-sm text-gray-800 placeholder:text-gray-400 focus:outline-none"
            />
          </div>
          <div className="flex items-center justify-between bg-gray-50 px-3.5 py-2 text-theme-xs text-gray-500">
            <span>{formatCount(filtered.length)} {noun}s</span>
            <button type="button" onClick={toggleShown} className="font-medium text-brand-600 hover:underline" disabled={!filtered.length}>
              {allShownSelected ? 'Clear shown' : 'Select all shown'}
            </button>
          </div>
          <ul className="max-h-64 overflow-y-auto py-1">
            {filtered.length === 0 && <li className="px-4 py-6 text-center text-theme-sm text-gray-400">Nothing found</li>}
            {filtered.map((d) => {
              const on = selected.includes(d.code);
              return (
                <li key={d.code}>
                  <button type="button" onClick={() => toggle(d.code)} className={`flex w-full items-center gap-3 px-3.5 py-2 text-left hover:bg-gray-50 ${on ? 'bg-brand-50/40' : ''}`}>
                    <span className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-md border ${on ? 'border-brand-500 bg-brand-500 text-white' : 'border-gray-300 text-transparent'}`}>
                      <CheckIcon className="h-3 w-3" />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-theme-sm text-gray-800">{d.name}</span>
                    <span className="shrink-0 text-theme-xs text-gray-400">{d.hint ?? d.code}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {selected.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {selected.map((code) => (
            <span key={code} className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 py-1 pl-3 pr-1.5 text-theme-xs font-medium text-brand-700">
              <span className="truncate">{byCode.get(code)?.name || code}</span>
              <button type="button" onClick={() => toggle(code)} aria-label={`Remove ${byCode.get(code)?.name || code}`} className="flex h-[18px] w-[18px] items-center justify-center rounded-full hover:bg-brand-100">
                <XIcon className="h-3 w-3" />
              </button>
            </span>
          ))}
          <button type="button" onClick={() => onChange([])} className="px-1 text-theme-xs font-medium text-gray-500 hover:text-error-600">
            Clear all
          </button>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- shared look

// A white card with a soft shadow; the page is built from these.
const CARD = 'rounded-2xl border border-gray-200 bg-white shadow-theme-xs';

// Today, Yesterday, or the date, for grouping lists by day.
function dayLabel(ms) {
  const d = new Date(ms);
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const diff = Math.round((start - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

function fmtTime(ms) {
  return new Date(ms).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
}

// The time a row is listed under: delivery time, or the scheduled time, or when it was saved.
function listTime(n) {
  return Date.parse(n.scheduledAt || n.sentAt || n.createdAt) || 0;
}

function groupByDay(list) {
  const groups = [];
  list.forEach((n) => {
    const label = dayLabel(listTime(n));
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.items.push(n);
    else groups.push({ label, items: [n] });
  });
  return groups;
}

function AudienceBadge({ audience, size = 'md' }) {
  const isEmp = audience === 'EMPLOYEES';
  const box = size === 'lg' ? 'h-11 w-11 rounded-xl' : 'h-9 w-9 rounded-lg';
  return (
    <span className={`flex shrink-0 items-center justify-center ${box} ${isEmp ? 'bg-blue-light-50 text-blue-light-600' : 'bg-brand-50 text-brand-600'}`}>
      {isEmp ? <UsersIcon className="h-[18px] w-[18px]" /> : <StoreIcon className="h-[18px] w-[18px]" />}
    </span>
  );
}

// How a notification looks to the people who get it. Used for the live preview and the inbox.
function NotificationCard({ title, message, audience, at, isNew = false, muted = false }) {
  return (
    <div className={`relative flex gap-3 rounded-2xl border p-4 transition-colors ${isNew ? 'border-brand-200 bg-brand-50/40' : 'border-gray-200 bg-white'}`}>
      {isNew && <span className="absolute left-0 top-4 h-8 w-1 rounded-r-full bg-brand-500" aria-hidden="true" />}
      <AudienceBadge audience={audience} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <p className={`text-theme-sm font-semibold ${muted ? 'text-gray-400' : 'text-gray-800'}`}>{title}</p>
          <span className="flex shrink-0 items-center gap-1.5 text-theme-xs text-gray-400">
            {isNew && <span className="rounded-full bg-brand-500 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">🆕 New</span>}
            {at}
          </span>
        </div>
        <p className={`mt-1 whitespace-pre-line break-words text-theme-sm ${muted ? 'text-gray-400' : 'text-gray-600'}`}>{message}</p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- composer

const EMPTY = { title: '', message: '', audience: 'DEALERS', scope: 'ALL', branches: [], dealerCodes: [], when: 'NOW', scheduledAt: '' };

function Composer({ dealers, dealersLoading, employeeCount, employeeBranches, onDone }) {
  const { user } = useAuth();
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(false);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  // Branch lists with head counts. Dealers by selling branch, employees by HR branch.
  const dealerBranches = useMemo(() => {
    const counts = new Map();
    dealers.forEach((d) => d.branch && counts.set(d.branch, (counts.get(d.branch) || 0) + 1));
    return [...counts].sort(([x], [y]) => x.localeCompare(y)).map(([branch, n]) => ({ code: branch, name: branch, hint: `${n} dealers` }));
  }, [dealers]);
  const empBranchItems = useMemo(() => employeeBranches.map((b) => ({ code: b.branch, name: b.branch, hint: `${b.people} people` })), [employeeBranches]);

  const isDealers = form.audience === 'DEALERS';
  const noun = isDealers ? 'dealers' : 'employees';
  const recipients = (() => {
    if (form.scope === 'ALL') return isDealers ? (dealersLoading ? null : dealers.length) : employeeCount;
    if (form.scope === 'SELECTED') return form.dealerCodes.length;
    return isDealers
      ? dealers.filter((d) => form.branches.includes(d.branch)).length
      : employeeBranches.filter((b) => form.branches.includes(b.branch)).reduce((sum, b) => sum + b.people, 0);
  })();

  const scheduleTime = form.scheduledAt ? new Date(form.scheduledAt) : null;
  const audienceProblem =
    form.scope === 'SELECTED' && form.dealerCodes.length === 0 ? 'Choose at least one dealer.'
    : form.scope === 'BRANCH' && form.branches.length === 0 ? 'Choose at least one branch.'
    : '';
  const messageProblem = !form.title.trim() ? 'Add a title.' : !form.message.trim() ? 'Write a message.' : '';
  const timeProblem = form.when === 'LATER' && (!scheduleTime || scheduleTime <= new Date()) ? 'Pick a time in the future.' : '';
  const problem = audienceProblem || messageProblem || timeProblem;

  async function submit(status) {
    setBusy(true);
    setError('');
    try {
      await notificationsApi.create({
        ...form,
        status,
        scheduledAt: scheduleTime ? scheduleTime.toISOString() : null,
        byName: user?.name,
      });
      setForm(EMPTY);
      setConfirm(false);
      onDone(status === 'Draft' ? 'Draft saved.' : status === 'Scheduled' ? 'Notification scheduled.' : 'Notification sent.');
    } catch (e) {
      setError(e.message);
      setConfirm(false);
    } finally {
      setBusy(false);
    }
  }

  const primaryStatus = form.when === 'LATER' ? 'Scheduled' : 'Sent';
  const scopeText = form.scope === 'ALL' ? `All ${noun}` : form.scope === 'BRANCH' ? `${form.branches.length} branch${form.branches.length === 1 ? '' : 'es'}` : `${form.dealerCodes.length} selected dealer${form.dealerCodes.length === 1 ? '' : 's'}`;
  const whenText = form.when === 'LATER' ? (scheduleTime ? fmtWhen(scheduleTime.toISOString()) : 'Pick a time') : 'Straight away';
  const labelCls = 'mb-1 block text-theme-xs font-medium text-gray-600';

  const scopeOptions = [
    { value: 'ALL', label: isDealers ? 'All dealers' : 'All employees' },
    { value: 'BRANCH', label: 'By branch' },
    ...(isDealers ? [{ value: 'SELECTED', label: 'Selected dealers' }] : []),
  ];

  const SELECT = `${FIELD} h-9 cursor-pointer appearance-none pr-8`;
  const Chevron = () => (
    <svg viewBox="0 0 20 20" className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <path d="m5 7.5 5 5 5-5" />
    </svg>
  );

  return (
    <section className={CARD}>
      <header className="flex items-center gap-2.5 border-b border-gray-100 px-4 py-2.5">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
          <SendIcon className="h-4 w-4" />
        </span>
        <h3 className="text-sm font-semibold text-gray-800">New notification</h3>
      </header>

      <div className="space-y-3 p-4">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <div>
            <label htmlFor="notification-audience" className={labelCls}>Send to</label>
            <div className="relative">
              <select
                id="notification-audience"
                value={form.audience}
                onChange={(e) => set({ audience: e.target.value, scope: 'ALL', branches: [], dealerCodes: [] })}
                className={SELECT}
              >
                <option value="DEALERS">Dealers</option>
                <option value="EMPLOYEES">Employees</option>
              </select>
              <Chevron />
            </div>
          </div>
          <div>
            <label htmlFor="notification-scope" className={labelCls}>{isDealers ? 'Which dealers' : 'Which employees'}</label>
            <div className="relative">
              <select id="notification-scope" value={form.scope} onChange={(e) => set({ scope: e.target.value })} className={SELECT}>
                {scopeOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
              <Chevron />
            </div>
          </div>
          <div>
            <label htmlFor="notification-when" className={labelCls}>When</label>
            <div className="relative">
              <select
                id="notification-when"
                value={form.when}
                onChange={(e) => set({ when: e.target.value, scheduledAt: e.target.value === 'LATER' ? form.scheduledAt || toLocalInput(new Date(Date.now() + 3600000)) : form.scheduledAt })}
                className={SELECT}
              >
                <option value="NOW">Send now</option>
                <option value="LATER">Schedule for later</option>
              </select>
              <Chevron />
            </div>
          </div>
        </div>

        {(form.scope === 'BRANCH' || (isDealers && form.scope === 'SELECTED') || form.when === 'LATER') && (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {form.scope === 'BRANCH' && (
              <div className="sm:col-span-2">
                <span className={labelCls}>Branches</span>
                <DealerPicker
                  dealers={isDealers ? dealerBranches : empBranchItems}
                  loading={isDealers ? dealersLoading : false}
                  selected={form.branches}
                  onChange={(b) => set({ branches: b })}
                  noun="branch"
                  placeholder="Choose branches"
                />
              </div>
            )}
            {isDealers && form.scope === 'SELECTED' && (
              <div className="sm:col-span-2">
                <span className={labelCls}>Dealers</span>
                <DealerPicker dealers={dealers} loading={dealersLoading} selected={form.dealerCodes} onChange={(codes) => set({ dealerCodes: codes })} />
              </div>
            )}
            {form.when === 'LATER' && (
              <div className={form.scope === 'ALL' ? 'sm:col-start-3' : ''}>
                <label htmlFor="notification-time" className={labelCls}>Send at</label>
                <input
                  id="notification-time"
                  type="datetime-local"
                  min={toLocalInput(new Date())}
                  value={form.scheduledAt}
                  onChange={(e) => set({ scheduledAt: e.target.value })}
                  className={`${FIELD} h-9`}
                />
              </div>
            )}
          </div>
        )}

        <div>
          <div className="mb-1 flex items-center justify-between">
            <label htmlFor="notification-title" className="text-theme-xs font-medium text-gray-600">Title</label>
            <span className="text-theme-xs text-gray-400">{form.title.length}/{TITLE_MAX}</span>
          </div>
          <input
            id="notification-title"
            value={form.title}
            maxLength={TITLE_MAX}
            placeholder="Short title"
            onChange={(e) => set({ title: e.target.value })}
            className={`${FIELD} h-9`}
          />
        </div>
        <div>
          <div className="mb-1 flex items-center justify-between">
            <label htmlFor="notification-message" className="text-theme-xs font-medium text-gray-600">Message</label>
            <span className="text-theme-xs text-gray-400">{form.message.length}/{MESSAGE_MAX}</span>
          </div>
          <textarea
            id="notification-message"
            rows={2}
            value={form.message}
            maxLength={MESSAGE_MAX}
            placeholder="Write the details here"
            onChange={(e) => set({ message: e.target.value })}
            className={`${FIELD} resize-none py-2`}
          />
        </div>

        {error && <Alert variant="error">{error}</Alert>}
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 px-4 py-2.5">
        <p className={`text-theme-sm ${problem ? 'text-warning-700' : 'text-gray-500'}`}>
          {problem || (
            <>
              Goes to <span className="font-semibold text-gray-800">{recipients === null ? '…' : formatCount(recipients)}</span> {noun} · {whenText}
            </>
          )}
        </p>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" disabled={busy || Boolean(audienceProblem || messageProblem)} onClick={() => submit('Draft')}>Save draft</Button>
          <Button size="sm" disabled={busy || Boolean(problem)} onClick={() => setConfirm(true)}>
            {form.when === 'LATER' ? <ClockIcon className="h-4 w-4" /> : <SendIcon className="h-4 w-4" />}
            {form.when === 'LATER' ? 'Schedule' : 'Send now'}
          </Button>
        </div>
      </footer>

      <Modal
        open={confirm}
        onClose={() => setConfirm(false)}
        locked={busy}
        title={form.when === 'LATER' ? 'Schedule this notification?' : 'Send this notification?'}
        subtitle={`${isDealers ? 'Dealer' : 'Employee'} · ${scopeText}`}
        icon={<SendIcon />}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" disabled={busy} onClick={() => setConfirm(false)}>Cancel</Button>
            <Button size="sm" isLoading={busy} onClick={() => submit(primaryStatus)}>{form.when === 'LATER' ? 'Schedule' : 'Send now'}</Button>
          </div>
        }
      >
        <NotificationCard title={form.title} message={form.message} audience={form.audience} at={form.when === 'LATER' ? 'Later' : 'Now'} />
        <p className="mt-4 text-theme-sm text-gray-500">
          This reaches {recipients === null ? 'all' : formatCount(recipients)} {noun}
          {form.when === 'LATER' && scheduleTime ? `, on ${fmtWhen(scheduleTime.toISOString())}` : ' straight away'}. A sent notification cannot be taken back.
        </p>
      </Modal>
    </section>
  );
}

// ---------------------------------------------------------------- history (people who send)

const STATUS_STYLE = {
  Sent: 'bg-success-50 text-success-700 ring-success-600/15',
  Scheduled: 'bg-warning-50 text-warning-700 ring-warning-600/15',
  Draft: 'bg-gray-100 text-gray-600 ring-gray-500/15',
};
const HISTORY_TABS = [
  { value: 'Sent', label: 'Sent' },
  { value: 'Scheduled', label: 'Scheduled' },
  { value: 'Draft', label: 'Drafts' },
];

function History({ items, loading, onRemove }) {
  const [tab, setTab] = useState('Sent');
  const [query, setQuery] = useState('');
  const counts = useMemo(() => {
    const c = { Sent: 0, Scheduled: 0, Draft: 0 };
    items.forEach((n) => { c[effectiveStatus(n)] += 1; });
    return c;
  }, [items]);
  const q = query.trim().toLowerCase();
  const shown = items
    .filter((n) => effectiveStatus(n) === tab)
    .filter((n) => !q || n.title.toLowerCase().includes(q) || n.message.toLowerCase().includes(q))
    .sort((a, b) => listTime(b) - listTime(a));

  return (
    <section className={CARD}>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 py-3">
        <h3 className="text-sm font-semibold text-gray-800">History</h3>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <div className="relative w-full sm:w-44">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search title or message" className={`${FIELD} h-9 pl-9`} />
          </div>
          <div className="relative w-full sm:w-32">
            <select aria-label="Status" value={tab} onChange={(e) => setTab(e.target.value)} className={`${FIELD} h-9 cursor-pointer appearance-none pr-8`}>
              {HISTORY_TABS.map((t) => (
                <option key={t.value} value={t.value}>{t.label} ({loading ? '…' : counts[t.value]})</option>
              ))}
            </select>
            <svg viewBox="0 0 20 20" className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="m5 7.5 5 5 5-5" /></svg>
          </div>
        </div>
      </header>

      {loading ? (
        <p className="px-5 py-12 text-center text-theme-sm text-gray-400">Loading…</p>
      ) : shown.length === 0 ? (
        <EmptyState icon="notifications" title={q ? 'Nothing matches this search' : `No ${HISTORY_TABS.find((t) => t.value === tab).label.toLowerCase()} yet`} hint="Notifications are listed here with who got them and when." />
      ) : (
        <div className="custom-scrollbar max-h-[28rem] overflow-y-auto px-5 pb-4">
          {groupByDay(shown).map((group) => (
            <div key={group.label}>
              <p className="sticky top-0 z-[1] bg-white/95 pb-2 pt-4 text-theme-xs font-semibold uppercase tracking-[0.08em] text-gray-400 backdrop-blur">{group.label}</p>
              <ol className="space-y-2">
                {group.items.map((n) => {
                  const status = effectiveStatus(n);
                  return (
                    <li key={n.id} className="group flex gap-3 rounded-xl border border-gray-100 bg-white px-3.5 py-3 transition-colors hover:bg-gray-50/70">
                      <AudienceBadge audience={n.audience} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-theme-sm font-semibold text-gray-800">{n.title}</p>
                          <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${STATUS_STYLE[status]}`}>{status}</span>
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-theme-xs text-gray-500">{n.message}</p>
                        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-theme-xs text-gray-400">
                          <span className="inline-flex items-center gap-1"><UsersIcon className="h-3.5 w-3.5" />{audienceLabel(n)}</span>
                          <span className="inline-flex items-center gap-1">
                            <ClockIcon className="h-3.5 w-3.5" />
                            {status === 'Scheduled' ? `Goes ${fmtWhen(n.scheduledAt)}` : status === 'Draft' ? 'Not sent' : fmtTime(listTime(n))}
                          </span>
                          {n.by && <span>By {n.by}</span>}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemove(n)}
                        title="Delete"
                        aria-label={`Delete ${n.title}`}
                        className="h-8 w-8 shrink-0 self-start rounded-lg text-gray-300 transition-colors hover:bg-error-50 hover:text-error-600 group-hover:text-gray-400"
                      >
                        <TrashIcon className="mx-auto h-4 w-4" />
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------- inbox (people who get them)

function Inbox({ items, loading, seenBefore }) {
  const [onlyNew, setOnlyNew] = useState(false);
  const delivered = items
    .map((n) => ({ n, at: deliveredAt(n) }))
    .filter((x) => x.at)
    .sort((a, b) => b.at - a.at);
  const newCount = delivered.filter((x) => x.at > seenBefore).length;
  const shown = onlyNew ? delivered.filter((x) => x.at > seenBefore) : delivered;

  const groups = [];
  shown.forEach((x) => {
    const label = dayLabel(x.at);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.items.push(x);
    else groups.push({ label, items: [x] });
  });

  return (
    <section className={CARD}>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 py-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
            <BellIcon className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-gray-800">Your notifications</h3>
            <p className="text-theme-xs text-gray-500">
              {loading ? 'Loading…' : newCount > 0 ? `🆕 ${newCount} new since your last visit` : 'You are all caught up ✅'}
            </p>
          </div>
        </div>
        <div className="relative w-full sm:w-32">
          <select aria-label="Show" value={onlyNew ? 'NEW' : 'ALL'} onChange={(e) => setOnlyNew(e.target.value === 'NEW')} className={`${FIELD} h-9 cursor-pointer appearance-none pr-8`}>
            <option value="ALL">All</option>
            <option value="NEW">New only ({newCount})</option>
          </select>
          <svg viewBox="0 0 20 20" className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="m5 7.5 5 5 5-5" /></svg>
        </div>
      </header>

      {loading ? (
        <p className="px-5 py-12 text-center text-theme-sm text-gray-400">Loading…</p>
      ) : shown.length === 0 ? (
        <EmptyState icon="notifications" title={onlyNew ? 'No new notifications' : 'No notifications yet'} hint="Messages from Duroply will show here." />
      ) : (
        <div className="px-5 pb-4">
          {groups.map((group) => (
            <div key={group.label}>
              <p className="pb-2 pt-4 text-theme-xs font-semibold uppercase tracking-[0.08em] text-gray-400">{group.label}</p>
              <ol className="space-y-2">
                {group.items.map(({ n, at }) => (
                  <li key={n.id}>
                    <NotificationCard title={n.title} message={n.message} audience={n.audience} at={fmtTime(at)} isNew={at > seenBefore} />
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------- page

// Super Admin, or an Admin given Notifications, sends. Everyone else (dealers) reads.
function canSend(user) {
  const roles = user?.roles || [];
  if (roles.includes('SUPERADMIN')) return true;
  return roles.includes('ADMIN') && (user?.permissions || []).includes('notifications');
}

export default function NotificationsPage() {
  const { user } = useAuth();
  const sender = canSend(user);
  // Read once, before the header marks everything as seen.
  const [seenBefore] = useState(() => getSeenBefore(user?.id));
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dealers, setDealers] = useState([]);
  const [dealersLoading, setDealersLoading] = useState(true);
  const [employeeCount, setEmployeeCount] = useState(null);
  const [employeeBranches, setEmployeeBranches] = useState([]);
  const [notice, setNotice] = useState('');
  const [loadError, setLoadError] = useState('');
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  async function reload() {
    try {
      setItems(await notificationsApi.list());
      setLoadError('');
    } catch (e) {
      setLoadError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    reload();
    if (!sender) return;
    notificationsApi.dealers().then(setDealers).catch(() => {}).finally(() => setDealersLoading(false));
    notificationsApi.employeeCount().then(setEmployeeCount).catch(() => {});
    notificationsApi.employeeBranches().then(setEmployeeBranches).catch(() => {});
  }, [sender]);

  useEffect(() => {
    if (!notice) return undefined;
    const t = setTimeout(() => setNotice(''), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  async function confirmDelete() {
    setDeleting(true);
    try {
      await notificationsApi.remove(toDelete.id);
      setToDelete(null);
      setNotice('Notification deleted.');
      await reload();
    } catch (e) {
      setLoadError(e.message);
      setToDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  if (!sender) {
    return (
      <ModulePage title="Notifications" description="Messages sent to you from Duroply." live>
        {loadError && <Alert variant="error">{loadError}</Alert>}
        <Inbox items={items} loading={loading} seenBefore={seenBefore} />
      </ModulePage>
    );
  }

  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const sent = items.filter((n) => effectiveStatus(n) === 'Sent');
  const count = (list) => (loading ? undefined : formatCount(list.length));

  return (
    <ModulePage title="Notifications" description="Send a notification to employees or dealers and see what has gone out." live>
      <KpiStrip
        items={[
          { label: 'Sent This Month', value: count(sent.filter((n) => listTime(n) >= monthStart.getTime())), icon: 'notifications', tone: 'brand' },
          { label: 'To Employees', value: count(sent.filter((n) => n.audience === 'EMPLOYEES')), icon: 'dealers', tone: 'success' },
          { label: 'To Dealers', value: count(sent.filter((n) => n.audience === 'DEALERS')), icon: 'dealers', tone: 'gray' },
          { label: 'Scheduled', value: count(items.filter((n) => effectiveStatus(n) === 'Scheduled')), icon: 'outstanding', tone: 'warning' },
        ]}
      />
      {notice && <Alert variant="success">{notice}</Alert>}
      {loadError && <Alert variant="error">{loadError}</Alert>}

      {/* Form and history side by side on wide screens, so fields stay short. */}
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
        <Composer dealers={dealers} dealersLoading={dealersLoading} employeeCount={employeeCount} employeeBranches={employeeBranches} onDone={(m) => { setNotice(m); reload(); }} />
        <History items={items} loading={loading} onRemove={setToDelete} />
      </div>

      <Modal
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        locked={deleting}
        title="Delete this notification?"
        subtitle={toDelete?.title}
        icon={<TrashIcon />}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" disabled={deleting} onClick={() => setToDelete(null)}>Cancel</Button>
            <Button variant="danger" size="sm" isLoading={deleting} onClick={confirmDelete}>Delete</Button>
          </div>
        }
      >
        <p className="text-theme-sm text-gray-600">It will also disappear from the portal of the people who got it.</p>
      </Modal>
    </ModulePage>
  );
}
