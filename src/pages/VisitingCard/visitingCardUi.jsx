import { VC_STATUS_LABEL } from '../../api/visitingCardApi.js';

export const fmtDate = (value) =>
  value ? new Date(value).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
export const fmtDateTime = (value) =>
  value
    ? new Date(value).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : '—';

// Today in India, as YYYY-MM-DD, for the read-only date on the form. The
// database sets the real date when the requisition is saved.
export const todayIst = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

const icon = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
export const Icons = {
  user: (c = 'h-[18px] w-[18px]') => <svg {...icon} className={c}><circle cx="12" cy="8" r="3.6" /><path d="M5 20c.6-3.6 3.4-5.6 7-5.6s6.4 2 7 5.6" /></svg>,
  pin: (c = 'h-[18px] w-[18px]') => <svg {...icon} className={c}><path d="M12 21s-6.5-5.4-6.5-10.4a6.5 6.5 0 1 1 13 0C18.5 15.6 12 21 12 21z" /><circle cx="12" cy="10.5" r="2.3" /></svg>,
  branch: (c = 'h-[18px] w-[18px]') => <svg {...icon} className={c}><path d="M4 20V8l8-4 8 4v12M9 20v-5h6v5M8 11h.01M12 11h.01M16 11h.01" /></svg>,
  badge: (c = 'h-[18px] w-[18px]') => <svg {...icon} className={c}><rect x="3.5" y="6" width="17" height="12" rx="2.2" /><path d="M7.5 10.5h4M7.5 13.5h3M15 10.5h1.5M15 13.5h1.5" /></svg>,
  phone: (c = 'h-[18px] w-[18px]') => <svg {...icon} className={c}><path d="M6.6 3.5h2.8l1.4 3.8-1.9 1.3a11 11 0 0 0 5.5 5.5l1.3-1.9 3.8 1.4v2.8a1.9 1.9 0 0 1-2 1.9A15.5 15.5 0 0 1 4.7 5.5a1.9 1.9 0 0 1 1.9-2z" /></svg>,
  mail: (c = 'h-[18px] w-[18px]') => <svg {...icon} className={c}><rect x="3.5" y="5.5" width="17" height="13" rx="2.2" /><path d="m4 7.5 8 6 8-6" /></svg>,
  calendar: (c = 'h-[18px] w-[18px]') => <svg {...icon} className={c}><rect x="3.5" y="5" width="17" height="15" rx="2.2" /><path d="M8 3v4M16 3v4M3.5 10h17" /></svg>,
  id: (c = 'h-[18px] w-[18px]') => <svg {...icon} className={c}><rect x="3" y="5" width="18" height="14" rx="2.2" /><circle cx="9" cy="11" r="2" /><path d="M6.2 16c.4-1.4 1.5-2 2.8-2s2.4.6 2.8 2M14.5 10h4M14.5 13h3" /></svg>,
  manager: (c = 'h-[18px] w-[18px]') => <svg {...icon} className={c}><circle cx="9" cy="8" r="3.2" /><path d="M3.5 19c.5-3.2 2.8-5 5.5-5s5 1.8 5.5 5M16.5 5.5l1.2 1.2 2.3-2.4M16 12.5h4.5" /></svg>,
  check: (c = 'h-4 w-4') => <svg {...icon} className={c} strokeWidth={2.2}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>,
  cross: (c = 'h-4 w-4') => <svg {...icon} className={c} strokeWidth={2.2}><path d="M6 6l12 12M18 6 6 18" /></svg>,
  clock: (c = 'h-4 w-4') => <svg {...icon} className={c}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></svg>,
};

const CHIP_TONE = {
  PENDING_MANAGER: 'bg-warning-50 text-warning-700',
  PENDING_ADMIN: 'bg-blue-light-50 text-blue-light-700',
  COMPLETED: 'bg-success-50 text-success-700',
  REJECTED: 'bg-error-50 text-error-700',
};

export function VcStatusChip({ status }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-theme-xs font-medium ${CHIP_TONE[status] || 'bg-gray-100 text-gray-600'}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" aria-hidden="true" />
      {VC_STATUS_LABEL[status] || status}
    </span>
  );
}

// Where a requisition is on its way: Raised, Manager, Admin.
export function ProgressSteps({ row }) {
  const rejectedAt = row.status === 'REJECTED' ? (row.managerDecision === 'REJECTED' ? 'manager' : 'admin') : null;
  const steps = [
    { key: 'raised', label: 'Raised', note: fmtDate(row.createdAt), state: 'done' },
    {
      key: 'manager',
      label: 'Reporting Manager',
      note: row.managerDecision ? `${row.managerDecision === 'APPROVED' ? 'Approved' : 'Rejected'} · ${fmtDate(row.managerDecidedAt)}` : row.managerName || 'Waiting',
      state: row.managerDecision === 'APPROVED' ? 'done' : row.managerDecision === 'REJECTED' ? 'bad' : 'now',
    },
    {
      key: 'admin',
      label: 'Admin',
      note: row.adminDecision ? `${row.adminDecision === 'COMPLETED' ? 'Completed' : 'Rejected'} · ${fmtDate(row.adminDecidedAt)}` : row.status === 'PENDING_ADMIN' ? 'Waiting' : '—',
      state: row.adminDecision === 'COMPLETED' ? 'done' : row.adminDecision === 'REJECTED' ? 'bad' : row.status === 'PENDING_ADMIN' ? 'now' : 'next',
    },
  ];
  const tone = {
    done: 'bg-success-500 text-white',
    bad: 'bg-error-500 text-white',
    now: 'bg-brand-500 text-white ring-4 ring-brand-100',
    next: 'bg-gray-100 text-gray-400',
  };
  return (
    <ol className="grid grid-cols-3 gap-2" aria-label={rejectedAt ? `Rejected by the ${rejectedAt}` : 'Progress'}>
      {steps.map((s, i) => (
        <li key={s.key} className="relative flex flex-col items-center text-center">
          {i > 0 && <span className={`absolute right-1/2 top-4 h-0.5 w-full -translate-y-1/2 ${s.state === 'next' ? 'bg-gray-200' : 'bg-success-300'}`} aria-hidden="true" />}
          <span className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full ${tone[s.state]}`}>
            {s.state === 'done' ? Icons.check() : s.state === 'bad' ? Icons.cross() : s.state === 'now' ? Icons.clock() : <span className="text-theme-xs font-semibold">{i + 1}</span>}
          </span>
          <p className="mt-2 text-theme-xs font-semibold text-gray-800">{s.label}</p>
          <p className="mt-0.5 text-[11px] leading-4 text-gray-500">{s.note}</p>
        </li>
      ))}
    </ol>
  );
}

// Read-only details of one requisition, used in the dialogs.
export function RequisitionDetails({ row, showRequester = false }) {
  const items = [
    showRequester && ['Requested by', `${row.name}${row.employeeId ? ` (${row.employeeId})` : ''}`],
    ['Requisition no.', row.reqNo],
    ['Date', fmtDate(row.date)],
    ['Name on card', row.name],
    ['Designation', row.designation],
    ['Branch', row.branch],
    ['Location', row.location],
    ['Official mobile', row.mobile],
    ['Email id', row.email],
    row.documentNumber && ['Document number', row.documentNumber],
  ].filter(Boolean);
  return (
    <div className="flex flex-col gap-5">
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-3">
        {items.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-theme-xs font-medium uppercase tracking-wide text-gray-400">{label}</dt>
            <dd className="mt-0.5 break-words text-theme-sm font-medium text-gray-800">{value || '—'}</dd>
          </div>
        ))}
      </dl>
      <ProgressSteps row={row} />
      {(row.managerRemarks || row.adminRemarks) && (
        <div className="flex flex-col gap-2">
          {row.managerRemarks && (
            <p className="rounded-xl bg-gray-50 px-4 py-3 text-theme-sm text-gray-700"><span className="font-semibold">Manager remarks: </span>{row.managerRemarks}</p>
          )}
          {row.adminRemarks && (
            <p className="rounded-xl bg-gray-50 px-4 py-3 text-theme-sm text-gray-700"><span className="font-semibold">Admin remarks: </span>{row.adminRemarks}</p>
          )}
        </div>
      )}
    </div>
  );
}
