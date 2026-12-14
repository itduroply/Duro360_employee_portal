import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import ModulePage from '../../components/ModulePage/ModulePage.jsx';
import Button from '../../components/common/Button.jsx';
import TextInput from '../../components/common/TextInput.jsx';
import Select from '../../components/common/Select.jsx';
import Alert from '../../components/common/Alert.jsx';
import Modal from '../../components/common/Modal.jsx';
import { CloseIcon } from '../../components/common/icons.jsx';
import { HINT_ERROR, INPUT, INPUT_ERROR, INPUT_OK, LABEL } from '../../components/common/formStyles.js';
import { complaintsApi, isCertificatePath, isTermitePath, isVideoPath } from '../../api/complaintsApi';
import { addDays, formatDate } from '../../utils/format.js';
import ComplaintGate, { useComplaintRights } from './ComplaintGate.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { downloadComplaint } from './printComplaint.js';
import DealerAddresses, { addressesForPrint } from './DealerAddresses.jsx';
import LeadPicker from './LeadPicker.jsx';
import { useComplaintNatures } from './useComplaintNatures.js';
import { DecisionForm, canDecide, describeEdit } from './ComplaintApprovalsPanel.jsx';

// The complaint should close within 30 days of its date.
export const CLOSE_WITHIN_DAYS = 30;
// Site photographs needed to file a complaint.
const MIN_PHOTOS = 1;
const MAX_FILE_BYTES = 10 * 1024 * 1024; // matches the complaint-docs bucket limit
// The optional site video. Needs the complaint-docs bucket limit raised to match (see the storage note).
const VIDEO_MAX_BYTES = 50 * 1024 * 1024;
const EMPTY_FORM = {
  origin: 'DEALER', sellingBranch: '', dealerCode: '', customerName: '', customerMobile: '', leadNumber: '', invoiceNo: '',
  amount: '', remarks: '', branchRemarks: '', coordinatorRemarks: '', factoryResponse: '', physicalVisit: 'YES', visitDate: '',
};

// "OTHERS: cracks at the edge" -> { nature: 'OTHERS', other: 'cracks at the edge' }
// A saved value that is not on the list now (an old name, or one switched off) is kept as it is.
function splitNature(value) {
  const text = String(value ?? '').trim();
  if (!text) return { nature: '', other: '' };
  const m = text.match(/^others?\s*(?::\s*(.*))?$/i);
  if (m) return { nature: OTHER, other: (m[1] ?? '').trim() };
  return { nature: text, other: '' };
}

const baseName = (path) => String(path || '').split('/').pop();
const storedFile = (path) => ({ name: baseName(path), path });

// A saved complaint, turned into the form's own state. Product lines have no
// line key in the saved row, so their position stands in for it.
function formFromComplaint(c) {
  const lines = (Array.isArray(c.lines) ? c.lines : []).map((l, i) => ({ ...l, line_key: String(i) }));
  const defects = {};
  lines.forEach((l) => {
    const primary = splitNature(l.primary_nature);
    const secondary = splitNature(l.secondary_nature);
    defects[l.line_key] = {
      qty: l.qty_defective != null ? String(l.qty_defective) : '',
      primary: primary.nature,
      primaryOther: primary.other,
      secondary: secondary.nature,
      secondaryOther: secondary.other,
    };
  });
  return {
    lines,
    defects,
    form: {
      origin: c.origin,
      sellingBranch: c.selling_branch || '',
      dealerCode: c.dealer_code || '',
      customerName: c.customer_name || '',
      customerMobile: c.customer_mobile || '',
      leadNumber: c.lead_number || '',
      invoiceNo: c.invoice_no || '',
      amount: c.amount != null ? String(c.amount) : '',
      remarks: c.remarks || '',
      branchRemarks: c.branch_remarks || '',
      coordinatorRemarks: c.coordinator_remarks || '',
      factoryResponse: c.factory_response || '',
      physicalVisit: c.physical_visit ? 'YES' : 'NO',
      visitDate: c.physical_visit_date || '',
    },
    invoiceFile: c.invoice_path ? [storedFile(c.invoice_path)] : [],
    photos: (c.photo_paths ?? []).map(storedFile),
    certificate: (c.extra_paths ?? []).filter(isCertificatePath).map(storedFile),
    termite: (c.extra_paths ?? []).filter(isTermitePath).map(storedFile),
    video: (c.extra_paths ?? []).filter(isVideoPath).map(storedFile),
    extras: (c.extra_paths ?? []).filter((p) => !isCertificatePath(p) && !isTermitePath(p) && !isVideoPath(p)).map(storedFile),
    // Stand-ins for the lookups, so the locked selects still show the saved choice.
    branch: { name: c.selling_branch || c.branch_name || '' },
    dealer: { customer_code: c.dealer_code, customer_name: c.dealer_name, mobile_no: c.dealer_mobile, email: c.dealer_email },
    invoice: { document_number: c.invoice_no, document_date: c.invoice_date, manufacturing_factory: c.manufacturing_factory },
  };
}

// Today's date in India as YYYY-MM-DD. This is the complaint date.
const todayIso = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

// The "OTHERS" nature (same name as in the complaint_natures table) is saved as "OTHERS: <reason>".
export const OTHER = 'OTHERS';
export const natureText = (nature, other) => (nature === OTHER ? `${OTHER}: ${String(other ?? '').trim()}` : nature || '');

// Nature of complaint is picked per product line (primary is required, secondary optional).
// The choices are read from the database: see useComplaintNatures.
function NatureOptions({ natures, current }) {
  return (
    <>
      <option value="">— select —</option>
      {natures.map((n) => (
        <option key={n.code} value={n.name}>
          {n.name}
        </option>
      ))}
      {current && !natures.some((n) => n.name === current) && <option value={current}>{current}</option>}
    </>
  );
}

const ORIGINS = [
  {
    value: 'DEALER',
    title: 'Dealer',
    hint: 'Pre-sale — defect found at the dealer’s warehouse or shop, before resale.',
    icon: <path d="M4 20V6l8-3 8 3v14M9 20v-5h6v5M8 9h.01M12 9h.01M16 9h.01M8 12h.01M12 12h.01M16 12h.01" />,
  },
  {
    value: 'END_CUSTOMER',
    title: 'End-Customer',
    hint: 'Post-sale — issue found after installation or use at the customer’s site.',
    icon: (
      <>
        <circle cx="9" cy="8" r="3.2" />
        <path d="M3 19c.6-3.2 3-5 6-5s5.4 1.8 6 5" />
        <path d="M16 5.2a3 3 0 0 1 0 5.6M18 14.3c1.6.7 2.6 2.3 3 4.7" />
      </>
    ),
  },
];

const SECTION_ICONS = {
  parties: (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3 19c.6-3.2 3-5 6-5s5.4 1.8 6 5" />
      <path d="M16 5.2a3 3 0 0 1 0 5.6M18 14.3c1.6.7 2.6 2.3 3 4.7" />
    </>
  ),
  invoice: (
    <>
      <path d="M6 3h8l4 4v14H6z" />
      <path d="M14 3v4h4M9 12h6M9 16h6" />
    </>
  ),
  value: <path d="M7 5h10M7 9h10M7 5c5 0 7 2 7 4s-2 4-7 4l6 6" />,
  evidence: <path d="M20 11.5l-8 8a5 5 0 0 1-7-7l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7L9.8 17.2a1.7 1.7 0 0 1-2.4-2.4L15 7.2" />,
};

function Svg({ children, className = 'h-4 w-4' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

const CHECK = <path d="M5 12.5l4.5 4.5L19 7.5" />;

// One step of the form, as its own card. The badge turns green once the
// step's required fields are filled.
function Section({ id, step, icon, title, hint, done, children }) {
  return (
    <section id={id} className="scroll-mt-28 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-theme-sm">
      <header className="flex items-center gap-3 border-b border-gray-100 bg-gray-50/60 px-4 py-3 sm:px-5">
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
            done ? 'bg-success-500 text-white' : 'bg-brand-50 text-brand-500'
          }`}
        >
          <Svg className="h-4 w-4">{done ? CHECK : icon}</Svg>
        </span>
        <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3">
          <h3 className="text-theme-sm font-semibold text-gray-800">
            <span className="mr-1.5 text-gray-400">{step}</span>
            {title}
          </h3>
          {hint && <p className="hidden text-theme-xs text-gray-500 sm:block">{hint}</p>}
        </div>
      </header>
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  );
}

function Req({ children, note }) {
  return (
    <>
      {children} <span className="text-error-500">*</span>
      {note && <span className="ml-1 text-theme-xs font-normal text-gray-400">{note}</span>}
    </>
  );
}

// The amount box shows Indian commas (2,60,000) while the form keeps plain digits (260000).
// One decimal point and at most two decimals are kept.
function amountDigits(value) {
  const [whole, ...rest] = String(value ?? '').replace(/[^\d.]/g, '').split('.');
  return rest.length ? `${whole}.${rest.join('').slice(0, 2)}` : whole;
}
function withCommas(value) {
  const raw = amountDigits(value);
  if (raw === '') return '';
  const [whole, frac] = raw.split('.');
  return Number(whole).toLocaleString('en-IN') + (frac !== undefined ? `.${frac}` : '');
}

function formatRupees(value) {
  return `₹${Number(value).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

function fileSize(bytes) {
  return bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

// A dashed drop zone. Shows the chosen files below it, each with a remove
// button. `multiple` zones keep adding files; single zones replace.
export function FileDrop({ id, label, title, hint, accept, multiple = false, maxFiles, files, onChange, error, onReject, readOnly = false, urls, maxBytes = MAX_FILE_BYTES }) {
  const inputRef = useRef(null);
  const [isOver, setIsOver] = useState(false);

  function take(list) {
    const picked = Array.from(list || []);
    const tooBig = picked.find((f) => f.size > maxBytes);
    if (tooBig) {
      onReject(`${tooBig.name} is larger than ${Math.round(maxBytes / (1024 * 1024))} MB.`);
      return;
    }
    if (multiple && maxFiles && files.length + picked.length > maxFiles) {
      onReject(`You can attach only ${maxFiles} files. Remove one to add another.`);
      return;
    }
    onChange(multiple ? [...files, ...picked] : picked.slice(0, 1));
  }

  return (
    <div>
      <p className={LABEL} id={`${id}-label`}>
        {label}
      </p>
      {!readOnly && (
      <button
        type="button"
        id={id}
        aria-labelledby={`${id}-label`}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setIsOver(true);
        }}
        onDragLeave={() => setIsOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsOver(false);
          take(e.dataTransfer.files);
        }}
        className={`flex w-full items-center gap-3 rounded-xl border-2 border-dashed px-3.5 py-3 text-left transition-colors focus:outline-none focus:ring-3 focus:ring-brand-500/15 ${
          error ? 'border-error-300 bg-error-50/40' : isOver ? 'border-brand-400 bg-brand-50' : 'border-brand-200 bg-brand-25 hover:border-brand-300 hover:bg-brand-50'
        }`}
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-brand-500 shadow-theme-xs">
          <Svg className="h-4 w-4">{SECTION_ICONS.evidence}</Svg>
        </span>
        <span className="min-w-0">
          <span className="block text-theme-sm font-semibold text-gray-700">{title}</span>
          <span className="block text-theme-xs text-gray-500">{hint}</span>
        </span>
      </button>
      )}
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          take(e.target.files);
          e.target.value = '';
        }}
      />
      {error && <p className={HINT_ERROR}>{error}</p>}
      {files.length > 0 && (
        <ul className="mt-2 flex flex-col gap-1.5">
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`} className="flex items-center gap-3 rounded-lg border border-gray-200 bg-white px-3 py-2">
              {readOnly && urls?.[f.path] ? (
                <a href={urls[f.path]} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate text-theme-sm font-medium text-brand-600 hover:underline">{f.name}</a>
              ) : (
                <span className="min-w-0 flex-1 truncate text-theme-sm text-gray-700">{f.name}</span>
              )}
              {f.size != null && <span className="shrink-0 text-theme-xs text-gray-400">{fileSize(f.size)}</span>}
              {!readOnly && (
              <button
                type="button"
                onClick={() => onChange(files.filter((_, j) => j !== i))}
                aria-label={`Remove ${f.name}`}
                className="rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
              >
                <span className="block h-4 w-4 [&_svg]:h-4 [&_svg]:w-4">
                  <CloseIcon />
                </span>
              </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Dealer / End-Customer, as two large tabs in one track across the full width at
// the top of the form. Dealer is picked by default; the picked tab gets a red outline.
function OriginCards({ value, onChange, disabled = false }) {
  const current = ORIGINS.find((o) => o.value === value);
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-3 shadow-theme-sm">
      <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-gray-100 p-1.5" role="radiogroup" aria-label="Complaint origin">
        {ORIGINS.map((o) => {
          const active = value === o.value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={disabled}
              onClick={() => onChange(o.value)}
              className={`flex h-14 items-center justify-center gap-2.5 rounded-lg border-2 text-base font-semibold transition-all duration-200 focus:outline-none focus:ring-3 focus:ring-brand-500/20 disabled:cursor-not-allowed ${
                active
                  ? 'border-brand-500 bg-white text-brand-600 shadow-theme-sm'
                  : 'border-transparent text-gray-500 hover:bg-white/70 hover:text-gray-700 disabled:opacity-50'
              }`}
            >
              <Svg className="h-5 w-5">{o.icon}</Svg>
              {o.title}
            </button>
          );
        })}
      </div>
      {current?.hint && (
        <p className="mt-3 flex items-center justify-center gap-2 text-center text-theme-sm font-medium text-gray-700 sm:text-base">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-500">
            <Svg className="h-3.5 w-3.5">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 11v5M12 8h.01" />
            </Svg>
          </span>
          {current.hint}
        </p>
      )}
    </div>
  );
}

const trimNumber = (n) => String(Number(n));


function sizeLabel(l) {
  if (l.length_m == null || l.width_m == null) return { main: '—', sub: '' };
  return {
    main: `${trimNumber(l.length_m)} × ${trimNumber(l.width_m)} m`,
    sub: '',
  };
}

// The chosen dealer: a header with name and code, then a bordered table of
// details (two rows of four on a wide screen). Mobile and email are links.
function DealerCard({ id, dealer, sellingBranch }) {
  const initials = String(dealer.customer_name || dealer.customer_code || '?')
    .split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  const mobile = dealer.mobile_no;
  const email = dealer.email;
  const cells = [
    ['Zone', dealer.zone],
    ['Selling Branch', dealer.selling_branch || sellingBranch],
    ['Market', dealer.market_name],
    ['Cluster', dealer.cluster_name],
    ['City', dealer.city],
    ['Salesman', dealer.salesman],
    ['Dealer Mobile Number', mobile ? <a href={`tel:${mobile}`} className="text-brand-600 hover:underline">{mobile}</a> : 'Not on file', mobile],
    ['Dealer Email ID', email ? <a href={`mailto:${email}`} className="text-brand-600 hover:underline">{email}</a> : 'Not on file', email],
  ];
  return (
    <div id={id} className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-theme-xs">
      <div className="flex flex-wrap items-center gap-3 border-b border-brand-100 bg-gradient-to-r from-brand-50 to-white px-4 py-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-500 text-theme-sm font-bold text-white">{initials}</span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-600">Dealer Information</p>
          <p className="truncate text-base font-semibold text-gray-800" title={dealer.customer_name}>{dealer.customer_name || '—'}</p>
        </div>
        <div className="text-right">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">Dealer Code</p>
          <p className="font-mono text-theme-sm font-semibold text-gray-800">{dealer.customer_code || '—'}</p>
        </div>
      </div>
      <dl className="grid grid-cols-1 gap-px bg-gray-100 sm:grid-cols-2 lg:grid-cols-4">
        {cells.map(([label, value, raw]) => (
          <div key={label} className="min-w-0 bg-white px-4 py-2.5">
            <dt className="text-theme-xs text-gray-500">{label}</dt>
            <dd className="mt-0.5 break-words text-theme-sm font-semibold text-gray-800" title={typeof value === 'string' ? value : raw || undefined}>
              {value || '—'}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function InfoCard({ label, value }) {
  return (
    <div className="rounded-xl border border-gray-100 bg-gray-50 px-3.5 py-2">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">{label}</p>
      <p className="break-words text-theme-sm font-semibold text-gray-800" title={value || undefined}>{value || '—'}</p>
    </div>
  );
}

// Product lines of the chosen invoice: one row per item + thickness + size,
// with the defective quantity and nature of complaint for each line.
function InvoiceLines({ invoiceNo, lines, isLoading, error, defects, onChange, lineErrors, lockNature = false, title, headerAction }) {
  const { natures } = useComplaintNatures();
  if (!invoiceNo) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-gray-200 px-4 py-5 text-center text-theme-sm text-gray-500">
        <Svg className="h-5 w-5 text-gray-400">
          <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3zM4 7.5l8 4.5 8-4.5M12 12v9" />
        </Svg>
        Select an invoice above to pull in its product lines.
      </div>
    );
  }
  if (isLoading) return <p className="rounded-2xl border border-gray-200 px-4 py-6 text-center text-theme-sm text-gray-500">Loading product lines…</p>;
  if (error) return <Alert variant="error">{error}</Alert>;
  if (lines.length === 0) {
    return <p className="rounded-2xl border border-gray-200 px-4 py-6 text-center text-theme-sm text-gray-500">No product lines found for {invoiceNo}.</p>;
  }
  const involved = lines.filter((l) => Number(defects[l.line_key]?.qty) > 0).length;
  const cell = 'px-2 py-2.5 align-top';
  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
      <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2.5 text-theme-xs text-gray-500">
        <span className="font-medium text-gray-700">{title || `Product lines on ${invoiceNo}`}</span>
        <span className="flex items-center gap-3">
          <span>{involved} of {lines.length} with defects</span>
          {headerAction}
        </span>
      </div>
      <div className="custom-scrollbar overflow-x-auto">
        <table className="w-full min-w-[60rem] text-left text-theme-sm">
          <thead className="bg-gray-50 text-theme-xs uppercase tracking-wider text-gray-500">
            <tr>
              <th className="px-4 py-2.5 font-semibold">Product</th>
              <th className="px-2 py-2.5 font-semibold">Thick</th>
              <th className="px-2 py-2.5 font-semibold">Size</th>
              <th className="px-2 py-2.5 font-semibold">Qty Supplied</th>
              <th className="px-2 py-2.5 font-semibold">Qty Defective <span className="text-error-500">*</span></th>
              <th className="px-2 py-2.5 font-semibold">Primary Nature <span className="text-error-500">*</span></th>
              <th className="px-2 py-2.5 pr-4 font-semibold">Secondary Nature</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {lines.map((l) => {
              const size = sizeLabel(l);
              const d = defects[l.line_key] || {};
              const on = Number(d.qty) > 0;
              const overSupplied = l.quantity != null && Number(d.qty) > Number(l.quantity);
              const err = lineErrors?.[l.line_key] || {};
              return (
                <tr key={l.line_key} className={on ? 'bg-brand-25' : ''}>
                  <td className={`${cell} min-w-[11rem] px-4`}>
                    <span className="block font-medium text-gray-800">{l.item_name || 'Item'}</span>
                    {l.brand && <span className="block text-theme-xs text-gray-500">{l.brand}</span>}
                  </td>
                  <td className={`${cell} whitespace-nowrap text-gray-700`}>{l.thickness != null ? `${trimNumber(l.thickness)} mm` : '—'}</td>
                  <td className={`${cell} whitespace-nowrap text-gray-700`}>
                    {size.main}
                    {size.sub && <span className="block text-theme-xs text-gray-400">{size.sub}</span>}
                  </td>
                  <td className={`${cell} whitespace-nowrap font-medium text-gray-800`}>
                    {l.quantity != null ? Number(l.quantity).toLocaleString('en-IN') : '—'}
                  </td>
                  <td className={`${cell} w-28`}>
                    <input
                      type="number"
                      min="0"
                      max={l.quantity != null ? Math.floor(Number(l.quantity)) : undefined}
                      step="1"
                      inputMode="numeric"
                      placeholder="0"
                      value={d.qty ?? ''}
                      onChange={(e) => onChange(l.line_key, { qty: e.target.value })}
                      aria-label={`Defective quantity for ${l.item_name}`}
                      className={`${INPUT} ${err.qty || overSupplied ? INPUT_ERROR : INPUT_OK}`}
                    />
                    {overSupplied ? (
                      <p className={HINT_ERROR}>Defective qty cannot be more than Qty Supplied ({Number(l.quantity).toLocaleString('en-IN')}).</p>
                    ) : (
                      err.qty && <p className={HINT_ERROR}>{err.qty}</p>
                    )}
                  </td>
                  <td className={`${cell} w-56`}>
                    <Select
                      value={d.primary ?? ''}
                      onChange={(e) => onChange(l.line_key, { primary: e.target.value })}
                      aria-label={`Primary nature for ${l.item_name}`}
                      disabled={lockNature}
                      className={err.primary ? '!border-error-300' : ''}
                    >
                      <NatureOptions natures={natures} current={d.primary} />
                    </Select>
                    {err.primary && <p className={HINT_ERROR}>{err.primary}</p>}
                    {d.primary === OTHER && (
                      <>
                        <textarea
                          rows={2}
                          placeholder="Write the other reason"
                          value={d.primaryOther ?? ''}
                          onChange={(e) => onChange(l.line_key, { primaryOther: e.target.value })}
                          aria-label={`Other primary reason for ${l.item_name}`}
                          disabled={lockNature}
                          className={`${INPUT} ${err.primaryOther ? INPUT_ERROR : INPUT_OK} mt-2 h-auto min-h-16 resize-y py-2`}
                        />
                        {err.primaryOther && <p className={HINT_ERROR}>{err.primaryOther}</p>}
                      </>
                    )}
                  </td>
                  <td className={`${cell} w-56 pr-4`}>
                    <Select
                      value={d.secondary ?? ''}
                      onChange={(e) => onChange(l.line_key, { secondary: e.target.value })}
                      aria-label={`Secondary nature for ${l.item_name}`}
                      disabled={lockNature}
                    >
                      <NatureOptions natures={natures} current={d.secondary} />
                    </Select>
                    {d.secondary === OTHER && (
                      <>
                        <textarea
                          rows={2}
                          placeholder="Write the other reason"
                          value={d.secondaryOther ?? ''}
                          onChange={(e) => onChange(l.line_key, { secondaryOther: e.target.value })}
                          aria-label={`Other secondary reason for ${l.item_name}`}
                          disabled={lockNature}
                          className={`${INPUT} ${err.secondaryOther ? INPUT_ERROR : INPUT_OK} mt-2 h-auto min-h-16 resize-y py-2`}
                        />
                        {err.secondaryOther && <p className={HINT_ERROR}>{err.secondaryOther}</p>}
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="border-t border-gray-100 bg-gray-50 px-4 py-2.5 text-theme-xs text-gray-500">
        Nature of Complaint is captured per product line. Enter a defective quantity on at least one line.
      </p>
    </div>
  );
}

// The quantity of an addable product that is still free. Older databases do not send qty_left.
const leftOf = (l) => (l.qty_left != null ? Number(l.qty_left) : l.quantity != null ? Number(l.quantity) : null);

// Rows added while editing: the same columns as the product table above. The product is picked
// inside the row from the other products of the invoice, and fills in thickness, size and quantity.
function AddedRows({ rows, addable, defects, onKey, onChange, onRemove, errors }) {
  const { natures } = useComplaintNatures();
  if (rows.length === 0) return null;
  const cell = 'px-2 py-2.5 align-top';
  return (
    <div className="overflow-hidden rounded-xl border border-brand-200 bg-white">
      <div className="custom-scrollbar overflow-x-auto">
        <table className="w-full min-w-[60rem] text-left text-theme-sm">
          <thead className="bg-gray-50 text-theme-xs uppercase tracking-wider text-gray-500">
            <tr>
              <th className="px-4 py-2.5 font-semibold">Product <span className="text-error-500">*</span></th>
              <th className="px-2 py-2.5 font-semibold">Thick</th>
              <th className="px-2 py-2.5 font-semibold">Size</th>
              <th className="px-2 py-2.5 font-semibold">Qty Supplied</th>
              <th className="px-2 py-2.5 font-semibold">Qty Defective <span className="text-error-500">*</span></th>
              <th className="px-2 py-2.5 font-semibold">Primary Nature <span className="text-error-500">*</span></th>
              <th className="px-2 py-2.5 font-semibold">Secondary Nature</th>
              <th className="px-2 py-2.5 pr-4" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {rows.map((r) => {
              const line = addable.find((l) => l.line_key === r.key);
              const d = defects[r.rid] || {};
              const err = errors?.[r.rid] || {};
              const size = line ? sizeLabel(line) : { main: '—' };
              // What can still be added: supplied minus what the complaint already holds for this product.
              const left = line ? leftOf(line) : null;
              const overSupplied = left != null && Number(d.qty) > left;
              const choices = addable.filter((l) => l.line_key === r.key || !rows.some((o) => o.key === l.line_key));
              return (
                <tr key={r.rid} className={line ? 'bg-brand-25' : ''}>
                  <td className={`${cell} min-w-[14rem] px-4`}>
                    <Select
                      value={r.key}
                      onChange={(e) => onKey(r.rid, e.target.value)}
                      aria-label="Product to add"
                      className={err.product ? '!border-error-300' : ''}
                    >
                      <option value="">— select a product —</option>
                      {choices.map((l) => (
                        <option key={l.line_key} value={l.line_key}>
                          {l.item_name}{leftOf(l) != null && Number(l.qty_left) < Number(l.quantity) ? ` (${Number(leftOf(l)).toLocaleString('en-IN')} left)` : ''}
                        </option>
                      ))}
                    </Select>
                    {err.product && <p className={HINT_ERROR}>{err.product}</p>}
                    {line?.brand && <span className="mt-1 block text-theme-xs text-gray-500">{line.brand}</span>}
                  </td>
                  <td className={`${cell} whitespace-nowrap text-gray-700`}>{line?.thickness != null ? `${trimNumber(line.thickness)} mm` : '—'}</td>
                  <td className={`${cell} whitespace-nowrap text-gray-700`}>{size.main}</td>
                  <td className={`${cell} whitespace-nowrap font-medium text-gray-800`}>
                    {line?.quantity != null ? Number(line.quantity).toLocaleString('en-IN') : '—'}
                    {left != null && Number(left) < Number(line.quantity) && (
                      <span className="mt-0.5 block text-theme-xs font-normal text-gray-500">{Number(left).toLocaleString('en-IN')} left</span>
                    )}
                  </td>
                  <td className={`${cell} w-28`}>
                    <input
                      type="number"
                      min="0"
                      max={left != null ? Math.floor(Number(left)) : undefined}
                      step="1"
                      inputMode="numeric"
                      placeholder="0"
                      value={d.qty ?? ''}
                      onChange={(e) => onChange(r.rid, { qty: e.target.value })}
                      aria-label="Defective quantity"
                      className={`${INPUT} ${err.qty || overSupplied ? INPUT_ERROR : INPUT_OK}`}
                    />
                    {overSupplied ? (
                      <p className={HINT_ERROR}>Defective qty cannot be more than the quantity left ({Number(left).toLocaleString('en-IN')}).</p>
                    ) : (
                      err.qty && <p className={HINT_ERROR}>{err.qty}</p>
                    )}
                  </td>
                  <td className={`${cell} w-56`}>
                    <Select value={d.primary ?? ''} onChange={(e) => onChange(r.rid, { primary: e.target.value })} aria-label="Primary nature" className={err.primary ? '!border-error-300' : ''}>
                      <NatureOptions natures={natures} current={d.primary} />
                    </Select>
                    {err.primary && <p className={HINT_ERROR}>{err.primary}</p>}
                    {d.primary === OTHER && (
                      <>
                        <textarea
                          rows={2}
                          placeholder="Write the other reason"
                          value={d.primaryOther ?? ''}
                          onChange={(e) => onChange(r.rid, { primaryOther: e.target.value })}
                          aria-label="Other primary reason"
                          className={`${INPUT} ${err.primaryOther ? INPUT_ERROR : INPUT_OK} mt-2 h-auto min-h-16 resize-y py-2`}
                        />
                        {err.primaryOther && <p className={HINT_ERROR}>{err.primaryOther}</p>}
                      </>
                    )}
                  </td>
                  <td className={`${cell} w-56`}>
                    <Select value={d.secondary ?? ''} onChange={(e) => onChange(r.rid, { secondary: e.target.value })} aria-label="Secondary nature">
                      <NatureOptions natures={natures} current={d.secondary} />
                    </Select>
                    {d.secondary === OTHER && (
                      <>
                        <textarea
                          rows={2}
                          placeholder="Write the other reason"
                          value={d.secondaryOther ?? ''}
                          onChange={(e) => onChange(r.rid, { secondaryOther: e.target.value })}
                          aria-label="Other secondary reason"
                          className={`${INPUT} ${err.secondaryOther ? INPUT_ERROR : INPUT_OK} mt-2 h-auto min-h-16 resize-y py-2`}
                        />
                        {err.secondaryOther && <p className={HINT_ERROR}>{err.secondaryOther}</p>}
                      </>
                    )}
                  </td>
                  <td className={`${cell} pr-4`}>
                    <button
                      type="button"
                      onClick={() => onRemove(r.rid)}
                      aria-label="Remove this product row"
                      className="rounded-md p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                    >
                      <span className="block h-4 w-4 [&_svg]:h-4 [&_svg]:w-4">
                        <CloseIcon />
                      </span>
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// "File Complaint" page. Once saved, it opens Complaint History with the new
// complaint number shown at the top.
function FileComplaintForm({ onReset }) {
  const { natures } = useComplaintNatures();
  const navigate = useNavigate();
  const { user } = useAuth();
  // /complaints/edit/:id opens this same form, filled in with a saved complaint.
  // Only what the filer may still change stays open; the rest is locked.
  const { id: editId } = useParams();
  const isEdit = Boolean(editId);
  const [editState, setEditState] = useState({ loading: isEdit, error: '', complaintNo: '', complaintDate: '', targetCloseDate: '', actualCloseDate: '' });
  // The Coordinator has no history page; they go back to My Approvals.
  const { rights: pageRights, access: pageAccess } = useComplaintRights();
  const backPage = pageRights.canFile ? 'history' : 'approvals';
  const backLabel = pageRights.canFile ? 'Complaint History' : 'My Approvals';
  const toHistory = (state) => navigate(`${isEdit ? '../..' : '..'}/${backPage}`, { relative: 'path', state });
  // The Coordinator edits only the complaint amount and the defective quantity. Everything
  // else is shown but locked. The filer keeps the wider edit.
  const [filedBy, setFiledBy] = useState('');
  // Anyone who edits a complaint they did not file (the Coordinator, or the reporting manager at level 1).
  const coordinatorEdit = isEdit && Boolean(filedBy) && filedBy !== user?.id;
  const [fileUrls, setFileUrls] = useState({});
  const [done, setDone] = useState(null); // set once the complaint is saved: drives the success dialog
  // Edit mode: the saved row (for the approver's Approve button), the "edited" dialog, the approve dialog.
  const [savedRow, setSavedRow] = useState(null);
  const [editedNotice, setEditedNotice] = useState(null);
  const [approveOpen, setApproveOpen] = useState(false);
  const [approvedMessage, setApprovedMessage] = useState('');
  // An approver who opened Edit can also approve from here, while the complaint waits on them.
  const canWriteCoordinatorRemarks = isEdit && (Boolean(pageAccess?.isCoordinator) || Boolean(user?.roles?.includes('SUPERADMIN')));
  const canApproveHere = isEdit && Boolean(savedRow) && canDecide(savedRow, user, pageAccess);
  // The remark of the person who holds the complaint now (manager, level, factory or accounts). The
  // Coordinator uses the Coordinator remarks box above. It is saved with the Save button, without a decision.
  const stageRemarkBox = canApproveHere && savedRow?.status !== 'PENDING_COORDINATOR';
  const stageRemarkLabel = savedRow?.status === 'PENDING_ACCOUNTS' ? 'Accounts remarks' : savedRow?.status === 'PENDING_FACTORY' ? 'Factory remarks' : 'Manager remarks';
  const [stageRemark, setStageRemark] = useState('');
  const savedStatus = savedRow?.status;
  useEffect(() => {
    if (!isEdit || !editId || !savedStatus) return;
    let cancelled = false;
    complaintsApi.savedRemarks(editId).then((list) => {
      if (cancelled) return;
      const mine = list.find((r) => `PENDING_${r.stage}` === savedStatus);
      if (mine) setStageRemark(mine.remarks);
    });
    return () => {
      cancelled = true;
    };
  }, [isEdit, editId, savedStatus]);
  const [downloadError, setDownloadError] = useState('');
  const [downloading, setDownloading] = useState(false);
  async function download() {
    setDownloading(true);
    setDownloadError('');
    try {
      await downloadComplaint(done);
    } catch {
      setDownloadError('Could not create the PDF. Please try again.');
    } finally {
      setDownloading(false);
    }
  }
  const [form, setForm] = useState(EMPTY_FORM);
  const [invoiceFile, setInvoiceFile] = useState([]);
  const [photos, setPhotos] = useState([]);
  const [extras, setExtras] = useState([]);
  const [certificate, setCertificate] = useState([]);
  const [termite, setTermite] = useState([]);
  const [video, setVideo] = useState([]);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const [branches, setBranches] = useState([]);
  const [branchesState, setBranchesState] = useState({ loading: false, error: '' });
  const [dealers, setDealers] = useState([]);
  const [dealersState, setDealersState] = useState({ loading: false, error: '' });
  const [invoices, setInvoices] = useState([]);
  const [invoicesState, setInvoicesState] = useState({ loading: false, error: '' });
  const [lines, setLines] = useState([]);
  const [linesState, setLinesState] = useState({ loading: false, error: '' });
  const [defects, setDefects] = useState({});
  // Edit only: other lines of this invoice that can still be added, and the ones picked so far.
  // addable: undefined while loading, null if it could not be read, else the list.
  const [addable, setAddable] = useState(undefined);
  const [addNote, setAddNote] = useState('');
  // One entry per added row: { rid, key } where key is the chosen product line of the invoice.
  const [addRows, setAddRows] = useState([]);
  const [addedDefects, setAddedDefects] = useState({});
  // Every address of the chosen dealer. Shown read-only; never edited here.
  const [addresses, setAddresses] = useState([]);
  const [addressesLoading, setAddressesLoading] = useState(false);

  const set = (key, value) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  // Switching between Dealer and End-Customer starts the form over: the dealer,
  // invoice, product lines, amount, files and notes are cleared. Only the
  // default selling branch (the first tagged one) is kept.
  function changeOrigin(next) {
    if (next === form.origin) return;
    setForm({ ...EMPTY_FORM, origin: next, sellingBranch: branches[0]?.name ?? '' });
    setInvoiceFile([]);
    setPhotos([]);
    setExtras([]);
    setCertificate([]);
    setTermite([]);
    setVideo([]);
    setErrors({});
    setSubmitError('');
  }

  // The selling branches come from Assign Users: the database returns only the
  // branches this person is tagged with (every branch if none are tagged). The
  // first one is picked by default, and the dealers follow the picked branch.
  useEffect(() => {
    let cancelled = false;
    if (isEdit) {
      setEditState({ loading: true, error: '', complaintNo: '', complaintDate: '' });
      Promise.all([complaintsApi.get(editId), complaintsApi.editRights(editId)])
        .then(([row, rights]) => {
          if (cancelled) return;
          if (!row) throw new Error('This complaint was not found.');
          if (!rights?.canEditComplaint) {
            throw new Error('This complaint can no longer be edited. It is locked once an approver has decided on it.');
          }
          const saved = formFromComplaint(row);
          setSavedRow(row);
          setFiledBy(row.filed_by || '');
          setForm(saved.form);
          setInvoiceFile(saved.invoiceFile);
          setPhotos(saved.photos);
          setExtras(saved.extras);
          setCertificate(saved.certificate);
          setTermite(saved.termite);
          setVideo(saved.video);
          setBranches([saved.branch]);
          setDealers([saved.dealer]);
          setInvoices([saved.invoice]);
          setLines(saved.lines);
          setDefects(saved.defects);
          setEditState({
            loading: false,
            error: '',
            complaintNo: row.complaint_no,
            complaintDate: row.complaint_date || new Date(row.created_at).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }),
            targetCloseDate: row.target_close_date || '',
            actualCloseDate: row.actual_close_date || '',
          });
          // Zone and billing branch are not saved on the complaint. Read them
          // from the same lookups the filing form uses; the form works without them.
          complaintsApi
            .branches()
            .then((list) => {
              const hit = list.find((b) => b.name === saved.branch.name);
              if (!cancelled && hit) setBranches([{ ...saved.branch, ...hit }]);
            })
            .catch(() => {});
          complaintsApi
            .fileLinks(row)
            .then((list) => !cancelled && setFileUrls(Object.fromEntries(list.map((f) => [f.path, f.url]))))
            .catch(() => {});
          complaintsApi
            .dealerDetails(editId)
            .then((d) => !cancelled && d && setDealers([{ ...saved.dealer, ...Object.fromEntries(Object.entries(d).filter(([, v]) => v != null && v !== '')) }]))
            .catch(() => {});
          complaintsApi
            .addableLines(editId)
            .then((list) => !cancelled && setAddable(list))
            .catch(() => !cancelled && setAddable(null));
          complaintsApi
            .invoices(row.dealer_code)
            .then((list) => {
              const hit = list.find((i) => i.document_number === row.invoice_no);
              if (!cancelled && hit) setInvoices([{ ...saved.invoice, ...hit }]);
            })
            .catch(() => {});
        })
        .catch((err) => !cancelled && setEditState({ loading: false, error: err.message || 'Could not open this complaint.', complaintNo: '', complaintDate: '' }));
      return () => {
        cancelled = true;
      };
    }
    setForm(EMPTY_FORM);
    setInvoiceFile([]);
    setPhotos([]);
    setExtras([]);
    setCertificate([]);
    setTermite([]);
    setVideo([]);
    setErrors({});
    setSubmitError('');
    setDealers([]);
    setInvoices([]);
    setLines([]);
    setDefects({});
    setBranchesState({ loading: true, error: '' });
    complaintsApi
      .branches()
      .then((rows) => {
        if (cancelled) return;
        setBranches(rows);
        setBranchesState({ loading: false, error: '' });
        if (rows.length > 0) setForm((f) => ({ ...f, sellingBranch: rows[0].name }));
      })
      .catch((err) => !cancelled && setBranchesState({ loading: false, error: err.message || 'Could not load selling branches.' }));
    return () => {
      cancelled = true;
    };
  }, [isEdit, editId]);

  // Dealers follow the selling branch.
  useEffect(() => {
    if (isEdit) return undefined;
    setDealers([]);
    setDealersState({ loading: false, error: '' });
    if (!form.sellingBranch) return undefined;
    let cancelled = false;
    setDealersState({ loading: true, error: '' });
    complaintsApi
      .dealers(form.sellingBranch)
      .then((rows) => !cancelled && (setDealers(rows), setDealersState({ loading: false, error: '' })))
      .catch((err) => !cancelled && setDealersState({ loading: false, error: err.message || 'Could not load dealers.' }));
    return () => {
      cancelled = true;
    };
  }, [form.sellingBranch, isEdit]);

  const dealerCode = form.dealerCode;
  const sellingBranch = form.sellingBranch;
  const dealer = useMemo(() => dealers.find((d) => d.customer_code === dealerCode), [dealers, dealerCode]);

  // The dealer's addresses follow the dealer (filing) or the saved complaint (edit).
  useEffect(() => {
    setAddresses([]);
    if (!isEdit && !dealerCode) {
      setAddressesLoading(false);
      return undefined;
    }
    let cancelled = false;
    setAddressesLoading(true);
    (isEdit ? complaintsApi.dealerAddressesFor(editId) : complaintsApi.dealerAddresses(dealerCode))
      .then((rows) => !cancelled && setAddresses(rows))
      .catch(() => {})
      .finally(() => !cancelled && setAddressesLoading(false));
    return () => {
      cancelled = true;
    };
  }, [dealerCode, isEdit, editId]);

  // Invoices follow the dealer.
  useEffect(() => {
    if (isEdit) return undefined;
    setInvoices([]);
    setLines([]);
    setDefects({});
    if (!dealerCode) return undefined;
    let cancelled = false;
    setInvoicesState({ loading: true, error: '' });
    complaintsApi
      .invoices(dealerCode)
      .then((rows) => !cancelled && (setInvoices(rows), setInvoicesState({ loading: false, error: '' })))
      .catch((err) => !cancelled && setInvoicesState({ loading: false, error: err.message || 'Could not load invoices.' }));
    return () => {
      cancelled = true;
    };
  }, [dealerCode, isEdit]);

  // Product lines follow the invoice; all start ticked.
  useEffect(() => {
    if (isEdit) return undefined;
    setLines([]);
    setDefects({});
    if (!dealerCode || !form.invoiceNo) return undefined;
    let cancelled = false;
    setLinesState({ loading: true, error: '' });
    complaintsApi
      .invoiceLines(dealerCode, form.invoiceNo)
      .then((rows) => {
        if (cancelled) return;
        setLines(rows);
        setLinesState({ loading: false, error: '' });
      })
      .catch((err) => !cancelled && setLinesState({ loading: false, error: err.message || 'Could not load product lines.' }));
    return () => {
      cancelled = true;
    };
  }, [dealerCode, form.invoiceNo, isEdit]);

  const invoice = useMemo(() => invoices.find((i) => i.document_number === form.invoiceNo), [invoices, form.invoiceNo]);

  // Display only: the invoice list newest first, with an optional month filter.
  // The loaded list itself and how an invoice is picked stay as they are.
  const [invoiceMonth, setInvoiceMonth] = useState('');
  useEffect(() => setInvoiceMonth(''), [dealerCode]);
  const monthKey = (i) => String(i.document_date || '').slice(0, 7);
  const sortedInvoices = useMemo(
    () => [...invoices].sort((a, b) => String(b.document_date || '').localeCompare(String(a.document_date || ''))),
    [invoices],
  );
  const invoiceMonths = useMemo(() => {
    const counts = new Map();
    sortedInvoices.forEach((i) => {
      const k = monthKey(i);
      if (k) counts.set(k, (counts.get(k) || 0) + 1);
    });
    return [...counts].map(([key, count]) => ({
      key,
      count,
      label: new Date(`${key}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }),
    }));
  }, [sortedInvoices]);
  const shownInvoices = useMemo(() => {
    if (!invoiceMonth) return sortedInvoices;
    // Keep the picked invoice in the list, so the box does not go blank.
    return sortedInvoices.filter((i) => monthKey(i) === invoiceMonth || i.document_number === form.invoiceNo);
  }, [sortedInvoices, invoiceMonth, form.invoiceNo]);
  const branch = useMemo(() => branches.find((b) => b.name === sellingBranch), [branches, sellingBranch]);
  const isEndCustomer = form.origin === 'END_CUSTOMER';

  // The picked lead's details (architect, project, city ...). A lead number saved
  // earlier (edit mode) is looked up once, so its details show too.
  const [lead, setLead] = useState(null);
  const leadNumber = isEndCustomer ? form.leadNumber : '';
  useEffect(() => {
    if (!leadNumber) {
      setLead(null);
      return undefined;
    }
    if (lead?.lead_code === leadNumber) return undefined;
    let cancelled = false;
    complaintsApi
      .searchLeads(leadNumber, true)
      .then((rows) => !cancelled && setLead(rows[0] ?? { lead_code: leadNumber, missing: true }))
      .catch(() => !cancelled && setLead(null));
    return () => {
      cancelled = true;
    };
  }, [leadNumber, lead?.lead_code]);

  const today = todayIso();
  const complaintDate = isEdit ? editState.complaintDate : today;
  const targetCloseDate = isEdit && editState.targetCloseDate ? editState.targetCloseDate : complaintDate ? addDays(complaintDate, CLOSE_WITHIN_DAYS) : '';
  // A trading invoice has no factory: leave the field blank.
  const rawFactory = invoice?.manufacturing_factory || '';
  const factory = /trading/i.test(rawFactory) ? '' : rawFactory;

  function changeDefect(id, patch) {
    setDefects((d) => ({ ...d, [id]: { ...d[id], ...patch } }));
    setErrors((e) => ({ ...e, lines: undefined, lineErrors: undefined }));
  }

  const clearAddErrors = () => setErrors((e) => ({ ...e, addLines: undefined, addErrors: undefined }));
  function changeAddedDefect(rid, patch) {
    setAddedDefects((d) => ({ ...d, [rid]: { ...d[rid], ...patch } }));
    clearAddErrors();
  }
  // A new empty row opens under the table. The product is chosen inside the row.
  function addRow() {
    if (addable === undefined) return;
    if (addable === null) return setAddNote('Could not load the other products of this invoice. Please try again later.');
    if (addable.length === 0) return setAddNote('Nothing is left to add. Every product of this invoice is already used in this complaint, for its full quantity.');
    if (addable.length <= addRows.length) return setAddNote('All the remaining products of this invoice are already added.');
    setAddNote('');
    setAddRows((rows) => [...rows, { rid: `r${Date.now()}${rows.length}`, key: '' }]);
  }
  function setRowKey(rid, key) {
    setAddRows((rows) => rows.map((r) => (r.rid === rid ? { ...r, key } : r)));
    clearAddErrors();
  }
  function removeRow(rid) {
    setAddRows((rows) => rows.filter((r) => r.rid !== rid));
    setAddedDefects(({ [rid]: _gone, ...rest }) => rest);
    setAddNote('');
    clearAddErrors();
  }
  const addedLines = addRows.map((r) => ({ rid: r.rid, line: (addable ?? []).find((l) => l.line_key === r.key) }));

  // Lines with a defective quantity are the ones the complaint is about.
  const involvedLines = useMemo(() => lines.filter((l) => Number(defects[l.line_key]?.qty) > 0), [lines, defects]);
  // A complaint (Dealer or End-Customer) with a termite nature as the primary or secondary nature needs a termite certificate.
  const termiteNames = natures.filter((n) => n.needsTermite).map((n) => n.name);
  // Checked as soon as TERMITE is picked, even before the defective quantity is typed, and also for
  // products added while editing.
  const isTermite = (d) => [d?.primary, d?.secondary].some((x) => x && termiteNames.includes(x));
  const needsTermite = lines.some((l) => isTermite(defects[l.line_key])) || addRows.some((r) => isTermite(addedDefects[r.rid]));

  function validate() {
    const e = {};
    if (!sellingBranch) e.sellingBranch = 'Select a selling branch.';
    if (!dealerCode) e.dealerCode = 'Select a dealer.';
    if (isEndCustomer) {
      if (!form.customerName.trim()) e.customerName = 'Customer name is required.';
      if (!/^[6-9]\d{9}$/.test(form.customerMobile.trim())) e.customerMobile = 'Enter a 10-digit mobile number.';
    }
    if (!form.invoiceNo) e.invoiceNo = 'Select an invoice.';
    else if (involvedLines.length === 0) e.lines = 'Enter a defective quantity on at least one product line.';
    else {
      const lineErrors = {};
      // A saved complaint keeps all its lines: each one needs a quantity.
      (isEdit ? lines : involvedLines).forEach((l) => {
        const d = defects[l.line_key] || {};
        const le = {};
        if (isEdit && !(Number(d.qty) > 0)) le.qty = 'Enter a whole number above zero.';
        else if (!Number.isInteger(Number(d.qty))) le.qty = 'Whole number only.';
        else if (l.quantity != null && Number(d.qty) > Number(l.quantity)) le.qty = `Defective qty cannot be more than Qty Supplied (${Number(l.quantity)}).`;
        if (!d.primary) le.primary = 'Select the primary nature.';
        if (d.primary === OTHER && !String(d.primaryOther ?? '').trim()) le.primaryOther = 'Write the other reason.';
        if (d.secondary === OTHER && !String(d.secondaryOther ?? '').trim()) le.secondaryOther = 'Write the other reason.';
        if (Object.keys(le).length) lineErrors[l.line_key] = le;
      });
      if (Object.keys(lineErrors).length) {
        e.lines = 'Fix the highlighted product lines.';
        e.lineErrors = lineErrors;
      }
    }
    // Lines added while editing need the same details as the first ones.
    if (isEdit && addedLines.length > 0) {
      const addErrors = {};
      addedLines.forEach(({ rid, line }) => {
        const d = addedDefects[rid] || {};
        const le = {};
        if (!line) le.product = 'Select the product.';
        if (!(Number(d.qty) > 0) || !Number.isInteger(Number(d.qty))) le.qty = 'Enter a whole number above zero.';
        else if (line && leftOf(line) != null && Number(d.qty) > leftOf(line)) le.qty = `Defective qty cannot be more than the quantity left (${leftOf(line)}).`;
        if (!d.primary) le.primary = 'Select the primary nature.';
        if (d.primary === OTHER && !String(d.primaryOther ?? '').trim()) le.primaryOther = 'Write the other reason.';
        if (d.secondary === OTHER && !String(d.secondaryOther ?? '').trim()) le.secondaryOther = 'Write the other reason.';
        if (Object.keys(le).length) addErrors[rid] = le;
      });
      if (Object.keys(addErrors).length) {
        e.addLines = 'Fix the highlighted added product rows.';
        e.addErrors = addErrors;
      }
    }
    if (form.physicalVisit === 'YES') {
      if (!form.visitDate) e.visitDate = 'Enter the physical visit date.';
      else if (form.visitDate > today) e.visitDate = 'The visit date cannot be in the future.';
    }
    if (!(Number(form.amount) > 0)) e.amount = 'Enter the complaint amount.';
    if (invoiceFile.length === 0) e.invoiceFile = 'Attach the invoice copy (Duro).';
    // Filing needs 3 site photographs. A saved complaint may keep fewer, but not none.
    if (photos.length < (isEdit ? 1 : MIN_PHOTOS)) e.photos = isEdit ? 'Attach at least one site photograph.' : `Attach at least ${MIN_PHOTOS} site photographs.`;
    // The Coordinator cannot change these two, so they are only required of the filer.
    if (!coordinatorEdit && !form.remarks.trim()) e.remarks = 'Enter the Dealer / Customer remarks.';
    if (!coordinatorEdit && !form.branchRemarks.trim()) e.branchRemarks = 'Enter the Branch remarks.';
    if (isEdit && pageAccess?.isCoordinator && !form.coordinatorRemarks.trim()) e.coordinatorRemarks = 'Enter the Coordinator remarks.';
    // Older End-Customer complaints have no certificate, so only a new filing needs one.
    if (isEndCustomer && !isEdit && certificate.length === 0) e.certificate = 'Attach the guarantee certificate.';
    if (needsTermite && termite.length === 0) e.termite = 'Attach the termite certificate. Termite is chosen as a nature of complaint.';
    return e;
  }

  // `mode` is 'APPROVED' or 'REJECTED' when the person pressed Save and Approve / Save and Reject.
  async function handleSubmit(ev, mode) {
    ev.preventDefault();
    const found = validate();
    setErrors(found);
    const keys = Object.keys(found);
    if (keys.length > 0) {
      setSubmitError(`${keys.length} field${keys.length > 1 ? 's' : ''} need${keys.length > 1 ? '' : 's'} attention.`);
      document.getElementById(`complaint-${keys[0]}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setSubmitError('');
    setIsSaving(true);
    if (isEdit) {
      // The version of the complaint before this save, to find the edits made by it.
      const versionBefore = Number(savedRow?.version ?? 0);
      try {
        const result = await complaintsApi.update({
          id: editId,
          amount: Number(form.amount),
          remarks: form.remarks.trim(),
          branchRemarks: form.branchRemarks.trim(),
          factoryResponse: factory ? form.factoryResponse : '',
          physicalVisit: form.physicalVisit === 'YES',
          visitDate: form.visitDate,
          lineDefects: lines.map((l, idx) => ({
            idx,
            qty_defective: Number(defects[l.line_key].qty),
            primary_nature: natureText(defects[l.line_key].primary, defects[l.line_key].primaryOther),
            secondary_nature: defects[l.line_key].secondary ? natureText(defects[l.line_key].secondary, defects[l.line_key].secondaryOther) : null,
          })),
          addLines: addedLines.map(({ rid, line }) => {
            const d = addedDefects[rid];
            return {
              line_key: line.line_key,
              qty_defective: Number(d.qty),
              primary_nature: natureText(d.primary, d.primaryOther),
              secondary_nature: d.secondary ? natureText(d.secondary, d.secondaryOther) : null,
            };
          }),
          invoice: invoiceFile[0].path ?? invoiceFile[0],
          photos: photos.map((f) => f.path ?? f),
          extras: extras.map((f) => f.path ?? f),
          certificate: isEndCustomer && certificate[0] ? certificate[0].path ?? certificate[0] : null,
          termite: needsTermite ? termite.map((f) => f.path ?? f) : [],
          video: video[0] ? video[0].path ?? video[0] : null,
        });
        // The Coordinator remarks are saved by their own call, only by a Coordinator or Super Admin.
        let remarksChanged = false;
        if (canWriteCoordinatorRemarks && form.coordinatorRemarks.trim() !== String(savedRow?.coordinator_remarks ?? '').trim()) {
          remarksChanged = await complaintsApi.setCoordinatorRemarks(editId, form.coordinatorRemarks.trim());
        }
        // Save only (no decision): keep the remark of this stage, so the filer sees who saved it and when.
        let remarkSaved = false;
        if (mode === 'SAVE' && canApproveHere) {
          const text = savedRow?.status === 'PENDING_COORDINATOR' ? form.coordinatorRemarks.trim() : stageRemark.trim();
          if (text) {
            // The edits made in this save (from the edit history) go with the remark.
            let changes = [];
            try {
              const log = await complaintsApi.editLog(editId);
              changes = log.filter((e) => e.kind === 'COMPLAINT' && e.version > versionBefore).flatMap((e) => describeEdit(e.changes));
            } catch {
              // The remark is still saved without the list.
            }
            await complaintsApi.saveRemark(editId, text, changes);
            remarkSaved = true;
          }
        }
        // Stay on this page. Read the complaint again so the version (and who it waits on) is current.
        let fresh = null;
        try {
          fresh = await complaintsApi.get(editId);
          if (fresh) {
            setSavedRow(fresh);
            // The products added in this save are now part of the complaint. Show them in the main
            // table, clear the "add" rows, and read again which products of the invoice are left.
            const again = formFromComplaint(fresh);
            setLines(again.lines);
            setDefects(again.defects);
            setAddRows([]);
            setAddedDefects({});
            setAddNote('');
            complaintsApi.addableLines(editId).then(setAddable).catch(() => setAddable(null));
          }
        } catch {
          // The dialog still shows; the Approve button keeps the row from before.
        }
        if (mode === 'APPROVED' || mode === 'REJECTED') {
          // The Coordinator's decision uses the Coordinator remarks typed on this page.
          const byCoordinator = canWriteCoordinatorRemarks && fresh?.status === 'PENDING_COORDINATOR';
          if (byCoordinator) {
            try {
              const decided = await complaintsApi.decide({
                complaintId: editId,
                decision: mode,
                reason: form.coordinatorRemarks.trim(),
                version: fresh.version,
              });
              setApprovedMessage(decided?.message || (mode === 'APPROVED' ? 'The complaint is approved.' : 'The complaint is rejected.'));
            } catch (err) {
              setSubmitError(`The edit was saved, but the decision failed: ${err.message || 'please try again.'}`);
            }
            return;
          }
          // Other approvers need to give a remark or reason first, so the decision box opens.
          if (fresh) {
            // What was typed in the remarks box goes into the decision box.
            if (stageRemarkBox && stageRemark.trim()) await complaintsApi.saveRemark(editId, stageRemark.trim());
            setApproveOpen(true);
            return;
          }
        }
        setEditedNotice({
          message: !result?.changed && !remarksChanged && !remarkSaved
            ? 'Nothing was changed.'
            : result.rerouted
              ? `It now goes to ${result.waitingOn || 'a different approver'} for approval.`
              : remarkSaved
                ? 'Your remarks are saved. The complaint filer can see them. The complaint is still with you for a decision.'
                : '',
          changed: Boolean(result?.changed) || remarksChanged || remarkSaved,
          complaintNo: result?.complaintNo || editState.complaintNo,
        });
      } catch (err) {
        setSubmitError(err.message || 'The complaint could not be saved.');
      } finally {
        setIsSaving(false);
      }
      return;
    }
    try {
      const { complaintNo, branchRemarksError } = await complaintsApi.file({
        origin: form.origin,
        selling_branch: sellingBranch,
        dealer_code: dealerCode,
        customer_name: isEndCustomer ? form.customerName.trim() : null,
        customer_mobile: isEndCustomer ? form.customerMobile.trim() : null,
        lead_number: isEndCustomer ? form.leadNumber.trim() : null,
        invoice_no: form.invoiceNo,
        // The server reads the rows back from the sales records by these keys.
        line_keys: involvedLines.map((l) => l.line_key),
        line_defects: involvedLines.map((l) => ({
          line_key: l.line_key,
          qty_defective: Number(defects[l.line_key].qty),
          primary_nature: natureText(defects[l.line_key].primary, defects[l.line_key].primaryOther),
          secondary_nature: defects[l.line_key].secondary ? natureText(defects[l.line_key].secondary, defects[l.line_key].secondaryOther) : null,
        })),
        physical_visit: form.physicalVisit === 'YES',
        physical_visit_date: form.physicalVisit === 'YES' ? form.visitDate : null,
        amount: Number(form.amount),
        remarks: form.remarks,
        branchRemarks: form.branchRemarks,
        factoryResponse: factory ? form.factoryResponse : '',
        invoiceFile: invoiceFile[0],
        photoFiles: photos,
        extraFiles: extras,
        certificateFile: isEndCustomer ? certificate[0] : null,
        termiteFiles: needsTermite ? termite : [],
        videoFile: video[0] ?? null,
      });
      // The complaint is saved and routed. The look-up only names who it waits on.
      let message = 'It is with the approver now.';
      try {
        const sent = await complaintsApi.notifyFiled(complaintNo);
        if (sent.waitingOn) message = `Sent to ${sent.waitingOn} for approval.`;
      } catch {
        // Keep the default message.
      }
      if (branchRemarksError) message += ` Branch remarks not saved: ${branchRemarksError}`;
      // Keep a copy of what was filed, for the success dialog and the print.
      setDone({
        complaintNo,
        message,
        complaintDate,
        targetCloseDate,
        originLabel: ORIGINS.find((o) => o.value === form.origin)?.title,
        isEndCustomer,
        customerName: form.customerName.trim(),
        customerMobile: form.customerMobile.trim(),
        leadNumber: form.leadNumber.trim(),
        sellingBranch,
        zone: branch?.zone || dealer?.zone || '',
        filedBy: user?.name || '',
        dealerName: dealer?.customer_name || '',
        dealerCode,
        dealerMobile: dealer?.mobile_no || '',
        dealerEmail: dealer?.email || '',
        dealerMarket: dealer?.market_name || '',
        dealerCity: dealer?.city || '',
        dealerState: dealer?.state || '',
        dealerGroup: dealer?.customer_group || '',
        dealerSalesman: dealer?.salesman || '',
        dealerZone: dealer?.zone || '',
        dealerAddresses: addressesForPrint(addresses),
        physicalVisit: form.physicalVisit === 'YES',
        visitDate: form.visitDate,
        invoiceNo: form.invoiceNo,
        invoiceDate: invoice?.document_date || '',
        factory,
        amount: Number(form.amount),
        lines: involvedLines.map((l) => ({
          ...l,
          supplied: l.quantity,
          qtyDefective: Number(defects[l.line_key].qty),
          primary: natureText(defects[l.line_key].primary, defects[l.line_key].primaryOther),
          secondary: defects[l.line_key].secondary ? natureText(defects[l.line_key].secondary, defects[l.line_key].secondaryOther) : '',
        })),
        invoiceFileName: invoiceFile[0]?.name || '',
        photoNames: photos.map((f) => f.name),
        extraNames: extras.map((f) => f.name),
        certificateName: isEndCustomer ? certificate[0]?.name || '' : '',
        termiteName: needsTermite ? termite.map((f) => f.name).filter(Boolean).join(', ') : '',
        filedAt: '',
        status: 'Registered',
        stage: message,
        remarks: form.remarks.trim(),
        branchRemarks: form.branchRemarks.trim(),
        factoryResponse: { SATISFIED: 'Satisfied', DISSATISFIED: 'Dissatisfied' }[form.factoryResponse] || '',
        routing: message,
      });
      return;
    } catch (err) {
      setSubmitError(err.message || 'Could not register this complaint.');
    } finally {
      setIsSaving(false);
    }
  }

  const textareaClass = `${INPUT} ${INPUT_OK} h-auto min-h-20 resize-y py-2.5`;

  // Progress through the three steps, for the badges and the progress chips.
  const partiesDone =
    Boolean(sellingBranch && dealerCode) &&
    (!isEndCustomer || Boolean(form.customerName.trim() && /^[6-9]\d{9}$/.test(form.customerMobile.trim())));
  const steps = [
    { id: 'step-parties', letter: 'A', title: 'Dealer', done: partiesDone },
    { id: 'step-invoice', letter: 'B', title: 'Invoice & amount', done: Boolean(form.invoiceNo) && involvedLines.length > 0 && Number(form.amount) > 0 },
    { id: 'step-evidence', letter: 'C', title: 'Evidence', done: invoiceFile.length > 0 && photos.length >= (isEdit ? 1 : MIN_PHOTOS) && (!isEndCustomer || isEdit || certificate.length > 0) && (!needsTermite || termite.length > 0) },
  ];

  if (isEdit && (editState.loading || editState.error)) {
    return (
      <ModulePage title="Edit Complaint" live actions={[{ label: backLabel, variant: 'secondary', onClick: () => toHistory() }]}>
        {editState.error ? <Alert variant="error">{editState.error}</Alert> : <p className="py-10 text-center text-theme-sm text-gray-500">Opening the complaint…</p>}
      </ModulePage>
    );
  }

  return (
    <ModulePage
      title={isEdit ? `Edit Complaint ${editState.complaintNo}` : 'Register Complaint'}
      live
      actions={[{ label: backLabel, variant: 'secondary', onClick: () => toHistory() }]}
    >
      <form id="file-complaint-form" onSubmit={handleSubmit} noValidate className="flex w-full min-w-0 flex-col gap-4">
        <OriginCards value={form.origin} onChange={changeOrigin} disabled={isEdit} />

        <nav aria-label="Progress" className="flex flex-wrap gap-2">
          {steps.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              onClick={(ev) => {
                ev.preventDefault();
                document.getElementById(s.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className={`flex items-center gap-2 rounded-full border px-3 py-1 text-theme-xs font-medium transition-colors ${
                s.done ? 'border-success-200 bg-success-50 text-success-700' : 'border-gray-200 bg-white text-gray-500 hover:border-brand-200 hover:text-brand-600'
              }`}
            >
              <span className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-semibold ${s.done ? 'bg-success-500 text-white' : 'bg-gray-100 text-gray-500'}`}>
                {s.done ? <Svg className="h-3 w-3">{CHECK}</Svg> : s.letter}
              </span>
              {s.title}
            </a>
          ))}
        </nav>

        <Section id="step-parties" step="A" icon={SECTION_ICONS.parties} title="Origination & Dealer" hint="Complaint source and dealer selection" done={steps[0].done}>
          <div className="grid grid-cols-1 gap-x-5 gap-y-4 md:grid-cols-2">
            <div className="grid grid-cols-1 gap-x-5 gap-y-4 md:col-span-2 md:grid-cols-2">

            <div id="complaint-sellingBranch">
              <Select
                id="complaint-branch"
                label={<Req>Selling Branch</Req>}
                value={form.sellingBranch}
                onChange={(e) => {
                  set('sellingBranch', e.target.value);
                  set('dealerCode', '');
                  set('invoiceNo', '');
                }}
                disabled={isEdit || branchesState.loading || branches.length <= 1}
                className={errors.sellingBranch ? '!border-error-300' : ''}
              >
                {branchesState.loading && <option value="">Loading branches…</option>}
                {!branchesState.loading && branches.length === 0 && <option value="">No selling branch assigned</option>}
                {branches.map((b) => (
                  <option key={b.name} value={b.name}>
                    {b.name}
                  </option>
                ))}
              </Select>
              {errors.sellingBranch && <p className={HINT_ERROR}>{errors.sellingBranch}</p>}
              {branchesState.error ? (
                <Alert variant="error" className="mt-2">{branchesState.error}</Alert>
              ) : (
                <p className="mt-1.5 text-theme-xs text-gray-500">
                  {branches.length > 1 ? `${branches.length} selling branches are tagged to you.` : 'Your selling branch.'}
                </p>
              )}
            </div>

            <div id="complaint-dealerCode">
              <Select
                id="complaint-dealer"
                label={<Req>Dealer Name</Req>}
                value={form.dealerCode}
                onChange={(e) => {
                  set('dealerCode', e.target.value);
                  set('invoiceNo', '');
                }}
                disabled={isEdit || !form.sellingBranch || dealersState.loading}
                className={errors.dealerCode ? '!border-error-300' : ''}
              >
                <option value="">
                  {!form.sellingBranch ? 'Select a selling branch first' : dealersState.loading ? 'Loading dealers…' : dealers.length === 0 ? 'No dealers in this branch' : '— select —'}
                </option>
                {dealers.map((d) => (
                  <option key={d.customer_code} value={d.customer_code}>
                    {d.customer_name} ({d.customer_code})
                  </option>
                ))}
              </Select>
              {errors.dealerCode && <p className={HINT_ERROR}>{errors.dealerCode}</p>}
              {dealersState.error ? (
                <Alert variant="error" className="mt-2">{dealersState.error}</Alert>
              ) : (
                <p className="mt-1.5 text-theme-xs text-gray-500">Dealers with sales in {form.sellingBranch || 'the selected branch'}.</p>
              )}
            </div>
            </div>

            {dealer && (
              <div className="md:col-span-2">
                <DealerCard id="complaint-dealer-details" dealer={dealer} sellingBranch={form.sellingBranch} />
              </div>
            )}

            {(dealer || isEdit) && (
              <div id="complaint-dealer-addresses" className="md:col-span-2">
                <DealerAddresses rows={addresses} loading={addressesLoading} />
              </div>
            )}

            <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-3 md:col-span-2">
              <TextInput
                id="complaint-date"
                label="Complaint Date"
                value={complaintDate ? formatDate(complaintDate) : ''}
                readOnly
                disabled={isEdit}
                hint={isEdit ? 'Filed date' : 'Today, automatic'}
              />
              <TextInput
                id="complaint-target-close-date"
                label="Target Close Date"
                value={targetCloseDate ? formatDate(targetCloseDate) : ''}
                readOnly
                disabled={isEdit}
                hint={`${CLOSE_WITHIN_DAYS} days from the complaint date`}
              />
              <TextInput
                id="complaint-actual-close-date"
                label="Actual Close Date"
                value={editState.actualCloseDate ? formatDate(editState.actualCloseDate) : ''}
                placeholder="Not closed yet"
                readOnly
                disabled={isEdit}
                hint="Set when approved or rejected"
              />
            </div>
            {factory && (
              <div className="md:col-span-2">
                <Select
                  id="complaint-factory-response"
                  label="Factory Response"
                  wrapperClassName="w-56"
                  value={form.factoryResponse}
                  disabled={coordinatorEdit}
                  onChange={(e) => set('factoryResponse', e.target.value)}
                >
                  <option value="">— select —</option>
                  <option value="SATISFIED">Satisfied</option>
                  <option value="DISSATISFIED">Dissatisfied</option>
                </Select>
              </div>
            )}
            <div className="grid grid-cols-1 items-start gap-x-4 gap-y-4 sm:grid-cols-3 md:col-span-2">
              <div id="complaint-visitDate" className="grid grid-cols-1 items-start gap-x-4 gap-y-3 sm:col-span-2 sm:grid-cols-2">
                <div>
                  <p className={LABEL} id="complaint-physical-visit-label">
                    <Req>Physical Visit</Req>
                  </p>
                  {(() => {
                    const on = form.physicalVisit === 'YES';
                    return (
                      <button
                        type="button"
                        role="switch"
                        aria-checked={on}
                        aria-labelledby="complaint-physical-visit-label"
                        disabled={isEdit}
                        onClick={() => {
                          set('physicalVisit', on ? 'NO' : 'YES');
                          if (on) set('visitDate', '');
                        }}
                        className="flex h-11 items-center gap-3 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <span
                          className={`relative inline-flex h-8 w-[4.5rem] shrink-0 items-center rounded-full border-2 transition-colors duration-200 ${
                            on ? 'border-brand-500 bg-brand-500' : 'border-gray-300 bg-gray-200'
                          }`}
                        >
                          <span className={`absolute text-[11px] font-bold uppercase tracking-wide ${on ? 'left-2.5 text-white' : 'right-3 text-gray-500'}`}>
                            {on ? 'Yes' : 'No'}
                          </span>
                          <span
                            className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow-theme-sm transition-all duration-200 ${on ? 'left-[calc(100%-1.625rem)]' : 'left-0.5'}`}
                          />
                        </span>
                        <span className={`text-theme-sm font-medium ${on ? 'text-brand-600' : 'text-gray-500'}`}>
                          {on ? 'Visit done' : 'No visit'}
                        </span>
                      </button>
                    );
                  })()}
                </div>
                {form.physicalVisit === 'YES' && (
                  <TextInput
                    id="complaint-visit-date"
                    label={<Req>Physical Visit Date</Req>}
                    type="date"
                    max={today}
                    value={form.visitDate}
                    onChange={(e) => set('visitDate', e.target.value)}
                    disabled={isEdit}
                    error={errors.visitDate}
                  />
                )}
              </div>
            </div>

            {isEndCustomer && (
              <div className="grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-3 md:col-span-2">
                <div id="complaint-customerName">
                  <TextInput
                    id="complaint-customer-name"
                    label={<Req>Customer Name</Req>}
                    placeholder="Name of the end-customer"
                    value={form.customerName}
                    onChange={(e) => set('customerName', e.target.value)}
                    disabled={isEdit}
                    error={errors.customerName}
                  />
                </div>
                <div id="complaint-customerMobile">
                  <TextInput
                    id="complaint-customer-mobile"
                    label={<Req>Customer Mobile</Req>}
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="10-digit mobile number"
                    value={form.customerMobile}
                    onChange={(e) => set('customerMobile', e.target.value.replace(/\D/g, ''))}
                    disabled={isEdit}
                    error={errors.customerMobile}
                  />
                </div>
                <div id="complaint-leadNumber">
                  <LeadPicker
                    id="complaint-lead-number"
                    label="Lead Number"
                    value={form.leadNumber}
                    onSelect={(picked) => {
                      setLead(picked);
                      set('leadNumber', picked?.lead_code || '');
                    }}
                    disabled={isEdit}
                  />
                </div>
              </div>
            )}

            {isEndCustomer && lead && (
              <div id="complaint-lead-details" className="md:col-span-2">
                {lead.missing ? (
                  <p className="text-theme-xs text-gray-500">Lead {lead.lead_code} is not in the lead report now.</p>
                ) : (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                    <InfoCard label="Architect" value={lead.linked_architect} />
                    <InfoCard label="Project" value={lead.project_name} />
                    <InfoCard label="City" value={lead.city} />
                    <InfoCard label="Linked Dealer" value={lead.linked_dealer} />
                    <InfoCard label="Lead Status" value={lead.lead_status} />
                  </div>
                )}
              </div>
            )}
          </div>
        </Section>

        <Section id="step-invoice" step="B" icon={SECTION_ICONS.invoice} title="Invoice & product lines"  done={steps[1].done}>
          <div className="mb-4 grid grid-cols-1 gap-x-5 gap-y-4 md:grid-cols-2 lg:grid-cols-[minmax(12rem,0.7fr)_1.3fr_1fr]">
            <div id="complaint-invoiceMonth" className="md:col-span-2 lg:col-span-1">
              <Select
                id="complaint-invoice-month"
                label="Invoice Month"
                value={invoiceMonth}
                onChange={(e) => setInvoiceMonth(e.target.value)}
                disabled={isEdit || !dealerCode || invoicesState.loading || invoiceMonths.length === 0}
              >
                <option value="">All months{invoices.length ? ` (${invoices.length})` : ''}</option>
                {invoiceMonths.map((m) => (
                  <option key={m.key} value={m.key}>
                    {m.label} ({m.count})
                  </option>
                ))}
              </Select>
              <p className="mt-1.5 text-theme-xs text-gray-500">Filter the invoice list by month.</p>
            </div>
            <div id="complaint-invoiceNo">
              <Select
                id="complaint-invoice"
                label={<Req>Invoice Number</Req>}
                value={form.invoiceNo}
                onChange={(e) => set('invoiceNo', e.target.value)}
                disabled={isEdit || !dealerCode || invoicesState.loading}
                className={errors.invoiceNo ? '!border-error-300' : ''}
              >
                <option value="">
                  {!dealerCode ? 'Select a dealer first' : invoicesState.loading ? 'Loading invoices…' : invoices.length === 0 ? 'No invoices found for this dealer' : '— select —'}
                </option>
                {shownInvoices.map((i) => (
                  <option key={i.document_number} value={i.document_number}>
                    {[i.document_number, i.document_date ? formatDate(i.document_date) : '', i.net_amount != null ? formatRupees(i.net_amount) : ''].filter(Boolean).join(' · ')}
                  </option>
                ))}
              </Select>
              {errors.invoiceNo ? (
                <p className={HINT_ERROR}>{errors.invoiceNo}</p>
              ) : (
                invoices.length > 0 && (
                  <p className="mt-1.5 text-theme-xs text-gray-500">
                    Latest invoice first{invoiceMonth ? ` · ${shownInvoices.length} in this month` : ''}.
                  </p>
                )
              )}
              {invoicesState.error && <Alert variant="error" className="mt-2">{invoicesState.error}</Alert>}
            </div>
            <div id="complaint-amount">
              <TextInput
                id="complaint-amount-input"
                label={<Req>Approx Complaint Amount (₹)</Req>}
                type="text"
                inputMode="decimal"
                placeholder="Approximate compensation value"
                value={withCommas(form.amount)}
                onChange={(e) => set('amount', amountDigits(e.target.value))}
                error={errors.amount}
              />
              <p className="-mt-3 text-theme-xs text-gray-500">The amount decides which manager level approves.</p>
            </div>
          </div>
          {form.invoiceNo && (
            <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
              <InfoCard label="Invoice Date" value={invoice?.document_date ? formatDate(invoice.document_date) : ''} />
              <InfoCard label="Zone" value={branch?.zone || dealer?.zone} />
              <InfoCard label="Billing Branch" value={invoice?.billing_branch} />
              <InfoCard label="Selling Branch" value={sellingBranch} />
              <InfoCard label="Manufacturing Factory" value={factory} />
            </div>
          )}
          <div id="complaint-lines">
            <InvoiceLines
              invoiceNo={form.invoiceNo}
              lines={lines}
              isLoading={linesState.loading}
              error={linesState.error}
              defects={defects}
              onChange={changeDefect}
              lineErrors={errors.lineErrors}
            />
            {errors.lines && <p className={HINT_ERROR}>{errors.lines}</p>}
          </div>

          {isEdit && !coordinatorEdit && (
            <div id="complaint-addLines" className="mt-3">
              <AddedRows
                rows={addRows}
                addable={addable ?? []}
                defects={addedDefects}
                onKey={setRowKey}
                onChange={changeAddedDefect}
                onRemove={removeRow}
                errors={errors.addErrors}
              />
              {errors.addLines && <p className={HINT_ERROR}>{errors.addLines}</p>}
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <Button type="button" variant="secondary" size="sm" onClick={addRow}>
                  + Add another product
                </Button>
                {addNote && <p className="text-theme-sm text-gray-600">{addNote}</p>}
              </div>
            </div>
          )}
        </Section>

        <Section id="step-evidence" step="C" icon={SECTION_ICONS.evidence} title="Evidence & remarks"  done={steps[2].done}>
          <div className="grid grid-cols-1 gap-x-5 gap-y-4 md:grid-cols-2">
            <div id="complaint-invoiceFile">
              <FileDrop
                id="complaint-invoice-file"
                readOnly={coordinatorEdit}
                urls={fileUrls}
                label={<Req>Invoice Copy (Duro)</Req>}
                title="Attach invoice"
                hint="PDF or image · one file only"
                accept="application/pdf,image/jpeg,image/png"
                files={invoiceFile}
                onChange={(f) => (setInvoiceFile(f), setErrors((e) => ({ ...e, invoiceFile: undefined })))}
                onReject={(m) => setErrors((e) => ({ ...e, invoiceFile: m }))}
                error={errors.invoiceFile}
              />
            </div>
            <div id="complaint-photos">
              <FileDrop
                id="complaint-photos-file"
                readOnly={coordinatorEdit}
                urls={fileUrls}
                label={<Req note="(1 to 5)">Site Photographs</Req>}
                title="Attach photo"
                hint="JPEG or PNG · up to 5 photos"
                accept="image/jpeg,image/png"
                multiple
                maxFiles={5}
                files={photos}
                onChange={(f) => (setPhotos(f), setErrors((e) => ({ ...e, photos: undefined })))}
                onReject={(m) => setErrors((e) => ({ ...e, photos: m }))}
                error={errors.photos}
              />
            </div>
            {isEndCustomer && (
              <div id="complaint-certificate">
                <FileDrop
                  id="complaint-certificate-file"
                readOnly={coordinatorEdit}
                urls={fileUrls}
                  label={<Req>Guarantee Certificate</Req>}
                  title="Attach guarantee certificate"
                  hint="PDF or image · one file only"
                  accept="application/pdf,image/jpeg,image/png"
                  files={certificate}
                  onChange={(f) => (setCertificate(f), setErrors((e) => ({ ...e, certificate: undefined })))}
                  onReject={(m) => setErrors((e) => ({ ...e, certificate: m }))}
                  error={errors.certificate}
                />
              </div>
            )}
            {needsTermite && (
              <div id="complaint-termite">
                <FileDrop
                  id="complaint-termite-file"
                readOnly={coordinatorEdit}
                urls={fileUrls}
                  label={<Req note="(1 to 5)">Termite Certificate</Req>}
                  title="Attach termite certificate"
                  hint="PDF or image · up to 5 files"
                  accept="application/pdf,image/jpeg,image/png"
                  multiple
                  maxFiles={5}
                  files={termite}
                  onChange={(f) => (setTermite(f), setErrors((e) => ({ ...e, termite: undefined })))}
                  onReject={(m) => setErrors((e) => ({ ...e, termite: m }))}
                  error={errors.termite}
                />
              </div>
            )}

            <div id="complaint-video">
              <FileDrop
                id="complaint-video-file"
                readOnly={coordinatorEdit}
                urls={fileUrls}
                label="Site Video (optional)"
                title="Attach video"
                hint="MP4, MOV or WebM · one file · up to 50 MB"
                accept="video/mp4,video/quicktime,video/webm"
                files={video}
                maxBytes={VIDEO_MAX_BYTES}
                onChange={(f) => (setVideo(f), setErrors((e) => ({ ...e, video: undefined })))}
                onReject={(m) => setErrors((e) => ({ ...e, video: m }))}
                error={errors.video}
              />
            </div>

            <div>
              <label htmlFor="complaint-remarks" className={LABEL}><Req>Dealer / Customer Remarks</Req></label>
              <textarea
                id="complaint-remarks"
                rows={2}
                value={form.remarks}
                disabled={coordinatorEdit}
                onChange={(e) => set('remarks', e.target.value)}
                className={`${textareaClass} ${errors.remarks ? '!border-error-300' : ''}`}
              />
              {errors.remarks && <p className={HINT_ERROR}>{errors.remarks}</p>}
            </div>
            <div id="complaint-branchRemarks">
              <label htmlFor="complaint-branch-remarks" className={LABEL}><Req>Branch Remarks</Req></label>
              <textarea
                id="complaint-branch-remarks"
                rows={2}
                maxLength={2000}
                value={form.branchRemarks}
                disabled={coordinatorEdit}
                onChange={(e) => set('branchRemarks', e.target.value)}
                className={`${textareaClass} ${errors.branchRemarks ? '!border-error-300' : ''}`}
              />
              {errors.branchRemarks && <p className={HINT_ERROR}>{errors.branchRemarks}</p>}
            </div>
            {isEdit && (
              <div id="complaint-coordinatorRemarks">
                <label htmlFor="complaint-coordinator-remarks" className={LABEL}>{pageAccess?.isCoordinator ? <Req>Coordinator Remarks</Req> : 'Coordinator Remarks'}</label>
                <textarea
                  id="complaint-coordinator-remarks"
                  rows={2}
                  maxLength={2000}
                  placeholder={canWriteCoordinatorRemarks ? '' : 'Written by the Complaint Coordinator'}
                  value={form.coordinatorRemarks}
                  disabled={!canWriteCoordinatorRemarks}
                  onChange={(e) => set('coordinatorRemarks', e.target.value)}
                  className={`${textareaClass} ${errors.coordinatorRemarks ? '!border-error-300' : ''}`}
                />
                {errors.coordinatorRemarks && <p className={HINT_ERROR}>{errors.coordinatorRemarks}</p>}
              </div>
            )}
            {stageRemarkBox && (
              <div id="complaint-stageRemark">
                <label htmlFor="complaint-stage-remark" className={LABEL}>{stageRemarkLabel}</label>
                <textarea
                  id="complaint-stage-remark"
                  rows={2}
                  maxLength={2000}
                  placeholder="Optional. Save keeps it without a decision. The complaint filer can see it."
                  value={stageRemark}
                  onChange={(e) => setStageRemark(e.target.value)}
                  className={textareaClass}
                />
              </div>
            )}

            {/* <div className="md:col-span-2">
              <FileDrop
                id="complaint-extra-file"
                label="Additional Supporting Documents"
                title="Attach document (optional)"
                hint="Optional"
                accept="application/pdf,image/jpeg,image/png"
                multiple
                files={extras}
                onChange={setExtras}
                onReject={(m) => setSubmitError(m)}
              />
            </div> */}
          </div>
        </Section>

        <div className="sticky bottom-3 z-10 flex flex-col gap-3 rounded-2xl border border-gray-200 bg-white/95 p-3 shadow-theme-md backdrop-blur sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="min-w-0 flex-1">
            {submitError ? <Alert variant="error">{submitError}</Alert> : <p className="text-theme-sm text-gray-500">{isEdit ? (canApproveHere ? 'Check the details, then save and decide.' : 'Check the details, then save the edit.') : 'Check the details, then register the complaint.'}</p>}
          </div>
          <div className="flex shrink-0 gap-3">
            {canApproveHere ? (
              <>
                <Button type="button" variant="primary" onClick={(e) => handleSubmit(e, 'APPROVED')} isLoading={isSaving} disabled={isSaving}>
                  Save and Approve
                </Button>
                <Button type="button" variant="danger" onClick={(e) => handleSubmit(e, 'REJECTED')} disabled={isSaving}>
                  Save and Reject
                </Button>
                <Button type="button" variant="secondary" onClick={(e) => handleSubmit(e, 'SAVE')} disabled={isSaving}>
                  Save
                </Button>
              </>
            ) : (
              <Button type="submit" isLoading={isSaving}>
                {isEdit ? 'Save' : 'Register Complaint'}
              </Button>
            )}
            <Button type="button" variant="secondary" onClick={() => toHistory()} disabled={isSaving}>
              Cancel
            </Button>
          </div>
        </div>
      </form>

      <Modal
        open={Boolean(done)}
        onClose={onReset}
        title="Complaint registered"
        subtitle="The complaint was filed successfully."
        icon={<Svg className="h-5 w-5">{CHECK}</Svg>}
        footer={
          <>
            <Button variant="secondary" onClick={() => toHistory()}>{backLabel}</Button>
            <Button variant="secondary" onClick={download} isLoading={downloading}>Download PDF</Button>
            <Button onClick={onReset}>Register Another</Button>
          </>
        }
      >
        {done && (
          <div className="flex flex-col items-center gap-3 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-success-500 text-white shadow-theme-sm">
              <Svg className="h-7 w-7">{CHECK}</Svg>
            </span>
            <p className="text-theme-sm text-gray-600">Your complaint number is</p>
            <p className="rounded-xl border border-success-200 bg-success-50 px-5 py-2 text-xl font-semibold tracking-wide text-gray-800">{done.complaintNo}</p>
            <p className="text-theme-sm text-gray-600">{done.message}</p>
            {downloadError && <Alert variant="error">{downloadError}</Alert>}
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(editedNotice)}
        onClose={() => setEditedNotice(null)}
        title="Complaint edited"
        subtitle={editedNotice?.complaintNo ? `Complaint ${editedNotice.complaintNo}` : ''}
        icon={<Svg className="h-5 w-5">{CHECK}</Svg>}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditedNotice(null)}>Stay on this page</Button>
            {canApproveHere && (
              <Button variant="danger" onClick={() => { setEditedNotice(null); setApproveOpen(true); }}>Approve</Button>
            )}
          </>
        }
      >
        {editedNotice && (
          <div className="flex flex-col items-center gap-3 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-success-500 text-white shadow-theme-sm">
              <Svg className="h-7 w-7">{CHECK}</Svg>
            </span>
            <p className="text-theme-base font-semibold text-gray-800">
              {editedNotice.changed ? 'Complaint is edited successfully' : 'Nothing was changed'}
            </p>
            {editedNotice.changed && editedNotice.message && <p className="text-theme-sm text-gray-600">{editedNotice.message}</p>}
          </div>
        )}
      </Modal>

      <Modal
        open={approveOpen && Boolean(savedRow)}
        size="wide"
        onClose={() => setApproveOpen(false)}
        title="Approve complaint"
        subtitle={savedRow ? `Complaint ${savedRow.complaint_no}` : ''}
      >
        {savedRow && (
          <>
            <p className="text-theme-sm text-gray-600">Changes you typed on this page and did not save are not part of this decision. Save the edit first.</p>
            <DecisionForm
              complaint={savedRow}
              onCancel={() => setApproveOpen(false)}
              onDone={(result) => {
                setApproveOpen(false);
                setApprovedMessage(result?.message || 'The complaint is approved.');
              }}
            />
          </>
        )}
      </Modal>

      <Modal
        open={Boolean(approvedMessage)}
        onClose={() => toHistory()}
        title="Decision saved"
        icon={<Svg className="h-5 w-5">{CHECK}</Svg>}
        footer={<Button onClick={() => toHistory()}>{backLabel}</Button>}
      >
        <p className="text-center text-theme-sm text-gray-600">{approvedMessage}</p>
      </Modal>
    </ModulePage>
  );
}

export default function FileComplaintPage() {
  // A new key remounts the form, so it starts empty for the next complaint.
  const [round, setRound] = useState(0);
  // The Coordinator may open the edit page without the right to file.
  const { id: editingId } = useParams();
  return (
    <ComplaintGate need={editingId ? 'edit' : 'file'}>
      <FileComplaintForm key={round} onReset={() => setRound((n) => n + 1)} />
    </ComplaintGate>
  );
}
