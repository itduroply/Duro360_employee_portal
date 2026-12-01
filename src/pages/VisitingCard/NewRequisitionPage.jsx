import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import ModulePage from '../../components/ModulePage/ModulePage.jsx';
import Alert from '../../components/common/Alert.jsx';
import Button from '../../components/common/Button.jsx';
import { visitingCardApi } from '../../api/visitingCardApi.js';
import { Icons, fmtDate, todayIst } from './visitingCardUi.jsx';

const LOCK = (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="5" y="11" width="14" height="9" rx="2" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </svg>
);

// Floating-label field: the label sits inside the box and lifts when there is a value.
function Field({ id, label, icon, error, readOnly = false, className = '', ...input }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <div className="relative">
        <input
          id={id}
          placeholder=" "
          readOnly={readOnly}
          tabIndex={readOnly ? -1 : undefined}
          aria-invalid={Boolean(error)}
          className={`peer h-14 w-full rounded-2xl border pb-1 pl-12 pr-10 pt-5 text-[15px] font-medium outline-none transition-all ${
            readOnly
              ? 'cursor-default border-transparent bg-gray-100/80 text-gray-600'
              : error
                ? 'border-error-300 bg-error-50/30 text-gray-900 focus:border-error-400 focus:ring-4 focus:ring-error-500/10'
                : 'border-gray-200 bg-white text-gray-900 shadow-[0_1px_2px_rgba(20,16,16,0.04)] hover:border-gray-300 focus:border-brand-400 focus:ring-4 focus:ring-brand-500/10'
          }`}
          {...input}
        />
        <label
          htmlFor={id}
          className="pointer-events-none absolute left-12 top-3 text-[11px] font-semibold uppercase tracking-wider text-gray-400 transition-all peer-placeholder-shown:top-[18px] peer-placeholder-shown:text-sm peer-placeholder-shown:font-normal peer-placeholder-shown:normal-case peer-placeholder-shown:tracking-normal peer-focus:top-3 peer-focus:text-[11px] peer-focus:font-semibold peer-focus:uppercase peer-focus:tracking-wider peer-focus:text-brand-500"
        >
          {label}
        </label>
        <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 transition-colors peer-focus:text-brand-500">{icon}</span>
        {readOnly && <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-gray-400">{LOCK}</span>}
      </div>
      {error && <p className="mt-1.5 pl-1 text-theme-xs text-error-500">{error}</p>}
    </div>
  );
}

const EMPTY = { name: '', location: '', branch: '', designation: '', mobile: '', email: '' };

function validate(v) {
  const e = {};
  if (!v.name.trim()) e.name = 'Enter the name for the card.';
  if (!v.location.trim()) e.location = 'Enter the location.';
  if (!v.branch.trim()) e.branch = 'Enter the branch.';
  if (!v.designation.trim()) e.designation = 'Enter the designation.';
  if (!/^(\+91)?[6-9]\d{9}$/.test(v.mobile.replace(/[\s-]/g, ''))) e.mobile = 'Enter a valid 10 digit mobile number.';
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email.trim())) e.email = 'Enter a valid email id.';
  return e;
}

export default function NewRequisitionPage() {
  const location = useLocation();
  const basePath = location.pathname.startsWith('/superadmin') ? '/superadmin' : '/admin';
  const [form, setForm] = useState(EMPTY);
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [touched, setTouched] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);
  const today = todayIst();

  useEffect(() => {
    let cancelled = false;
    visitingCardApi
      .profile()
      .then((p) => {
        if (cancelled) return;
        setInfo(p);
        setForm((f) => ({ ...f, name: p.name ?? '', designation: p.designation ?? '', branch: p.branch ?? '', mobile: p.mobile ?? '', email: p.email ?? '' }));
      })
      .catch((err) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const errors = useMemo(() => validate(form), [form]);
  const noManager = Boolean(info) && !info.managerName;
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const bind = (key) => ({
    id: `vc-${key}`,
    value: form[key],
    onChange: set(key),
    onBlur: () => setTouched((t) => ({ ...t, [key]: true })),
    error: touched[key] ? errors[key] : undefined,
    autoComplete: 'off',
  });

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (Object.keys(errors).length) {
      setTouched(Object.fromEntries(Object.keys(EMPTY).map((k) => [k, true])));
      return;
    }
    setSaving(true);
    try {
      const reqNo = await visitingCardApi.submit(form);
      setDone({ reqNo, managerName: info?.managerName });
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (done) {
    return (
      <ModulePage title="Visiting Card" live>
        <div className="mx-auto w-full max-w-2xl overflow-hidden rounded-[28px] border border-gray-200 bg-white text-center shadow-theme-sm">
          <div className="relative overflow-hidden bg-gradient-to-br from-[#1f1313] via-[#2b1414] to-brand-800 px-6 py-12 text-white">
            <span className="pointer-events-none absolute -right-16 -top-20 h-60 w-60 rounded-full bg-brand-500/40 blur-3xl" aria-hidden="true" />
            <span className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-[#f3d896] to-[#c9954a] text-[#3a1d12] shadow-xl ring-8 ring-white/10">{Icons.check('h-8 w-8')}</span>
            <h3 className="relative mt-5 text-2xl font-semibold">Requisition submitted</h3>
            <p className="relative mt-1.5 text-theme-sm text-white/70">
              Requisition no. <span className="font-semibold tracking-wide text-[#e9c27b]">{done.reqNo}</span>
            </p>
          </div>
          <div className="px-6 py-7">
            <p className="mx-auto max-w-md text-theme-sm text-gray-600">
              {done.managerName ? (
                <>
                  It is now with <span className="font-semibold text-gray-800">{done.managerName}</span>, your reporting manager. After approval it goes to the admin.
                </>
              ) : (
                'It is now with your reporting manager. After approval it goes to the admin.'
              )}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link to={`${basePath}/visiting-card/requisitions`}>
                <Button>View requisition history</Button>
              </Link>
              <Button
                variant="secondary"
                onClick={() => {
                  setDone(null);
                  setTouched({});
                }}
              >
                Raise another
              </Button>
            </div>
          </div>
        </div>
      </ModulePage>
    );
  }

  return (
    <ModulePage title="Visiting Card" live>
      <form
        onSubmit={submit}
        noValidate
        className="overflow-hidden rounded-[28px] border border-gray-200/80 bg-white shadow-theme-sm"
      >
        <div className="p-6 sm:p-8">
          {loading ? (
            <p className="py-16 text-center text-theme-sm text-gray-500">Loading your details…</p>
          ) : (
            <div className="flex flex-col gap-8">
              <div>
                <div className="mb-4 flex items-center gap-2.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-50 text-brand-500">{Icons.badge('h-4 w-4')}</span>
                  <h4 className="text-theme-sm font-semibold uppercase tracking-[0.14em] text-gray-700">Card details</h4>
                  <span className="h-px flex-1 bg-gradient-to-r from-gray-200 to-transparent" aria-hidden="true" />
                </div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <Field label="Name" icon={Icons.user()} {...bind('name')} />
                  <Field label="Location" icon={Icons.pin()} {...bind('location')} />
                  <Field label="Branch" icon={Icons.branch()} {...bind('branch')} />
                  <Field label="Designation" icon={Icons.badge()} {...bind('designation')} />
                  <Field label="Official mobile number" icon={Icons.phone()} inputMode="tel" maxLength={14} {...bind('mobile')} />
                  <Field label="Email id" icon={Icons.mail()} type="email" {...bind('email')} />
                </div>
              </div>

              <div>
                <div className="mb-4 flex items-center gap-2.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-50 text-brand-500">{Icons.calendar('h-4 w-4')}</span>
                  <h4 className="text-theme-sm font-semibold uppercase tracking-[0.14em] text-gray-700">Requisition info</h4>
                  <span className="h-px flex-1 bg-gradient-to-r from-gray-200 to-transparent" aria-hidden="true" />
                </div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <Field id="vc-date" label="Requisition date" icon={Icons.calendar()} readOnly value={fmtDate(today)} />
                  <Field id="vc-emp" label="Employee ID" icon={Icons.id()} readOnly value={info?.employeeId ?? '—'} />
                  <Field id="vc-mgr" label="Reporting manager" icon={Icons.manager()} readOnly value={info?.managerName ?? '—'} />
                </div>
                {noManager && (
                  <Alert variant="warning" className="mt-4">
                    No active reporting manager is on record for you, so this cannot be submitted. Ask the admin to update it.
                  </Alert>
                )}
              </div>

              {error && <Alert variant="error">{error}</Alert>}
            </div>
          )}
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-gray-100 bg-gray-50/70 px-6 py-5 sm:px-8">
          <p className="max-w-md text-theme-xs leading-5 text-gray-500">
            Your reporting manager gets this first. You can follow it under Requisition History.
          </p>
          <Button
            type="submit"
            isLoading={saving}
            disabled={loading || noManager}
            className="h-12 min-w-52 !rounded-xl bg-gradient-to-r from-brand-600 to-brand-500 px-7 text-[15px] shadow-[0_10px_24px_-8px_rgba(211,32,31,0.6)] hover:from-brand-700 hover:to-brand-600"
          >
            Submit requisition
          </Button>
        </footer>
      </form>
    </ModulePage>
  );
}
