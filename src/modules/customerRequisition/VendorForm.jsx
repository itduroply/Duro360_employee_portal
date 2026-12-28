import { useMemo, useState } from 'react';
import Button from '../../components/common/Button.jsx';
import { GST_STATES, ENTERPRISE_TYPES, MSME_CATEGORIES, TDS_SECTIONS, TDS_TYPES, VENDOR_CATS, VENDOR_GROUPS, VENDOR_GST_CATEGORIES } from './lib/constants.js';
import { MAX_ROWS, ROW, SECTION_FIELDS, emptyVendor, validateVendor, vendorFromRecord, vendorRecord } from './lib/vendorModel.js';
import { approveApplication, completeVendor, disapproveApplication, saveApplication } from './api/cvrApi.js';
import { DynTable, ImagePicker, ReadOnly, up } from './ui.jsx';
import ApprovalStepper from './ApprovalStepper.jsx';

// ── compact form pieces, used only on this form ─────────────────────
const INP =
  'h-9 w-full rounded-lg border bg-white px-2.5 text-[13px] text-gray-800 placeholder:text-gray-400 transition focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500';
const OK = 'border-gray-200 hover:border-gray-300 focus:border-brand-400 focus:ring-brand-500/15';
const ERR = 'border-error-300 bg-error-25 focus:border-error-400 focus:ring-error-500/15';
const GRID = 'grid grid-cols-1 gap-x-4 gap-y-3.5 sm:grid-cols-2 lg:grid-cols-4';
const SPAN = { 1: '', 2: 'sm:col-span-2', 3: 'sm:col-span-2 lg:col-span-3', 4: 'sm:col-span-2 lg:col-span-4' };

function F({ label, req, hint, error, errorText = 'Required', span = 1, children }) {
  return (
    <div className={SPAN[span]}>
      <label className="mb-1 block text-[11.5px] font-medium text-gray-600">
        {label}
        {req && <span className="ml-0.5 text-error-500">*</span>}
      </label>
      {children}
      {error ? <p className="mt-1 text-[11px] text-error-500">{errorText}</p> : hint ? <p className="mt-1 text-[11px] text-gray-400">{hint}</p> : null}
    </div>
  );
}

function Select({ value, onChange, options, placeholder = '— Select —', className, disabled }) {
  return (
    <div className="relative">
      <select value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} className={`${className} cursor-pointer appearance-none pr-8`}>
        <option value="">{placeholder}</option>
        {options.map((o) => (typeof o === 'string' ? <option key={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>))}
        {value && !options.some((o) => (typeof o === 'string' ? o : o.value) === value) && <option>{value}</option>}
      </select>
      <svg viewBox="0 0 20 20" className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <path d="m5 7.5 5 5 5-5" />
      </svg>
    </div>
  );
}

// Choice buttons in one pill track, in place of radio buttons.
function Segment({ value, options, onChange }) {
  return (
    <div className="inline-flex h-9 items-center gap-0.5 rounded-lg bg-gray-100 p-0.5">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          onClick={() => onChange(o)}
          className={`h-8 rounded-md px-3 text-[12.5px] font-medium transition ${value === o ? 'bg-white text-brand-600 shadow-theme-xs' : 'text-gray-500 hover:text-gray-800'}`}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

function Section({ icon, title, note, action, children }) {
  return (
    <section className="rounded-2xl border border-gray-200/80 bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
      <header className="flex items-center justify-between gap-3 border-b border-gray-100 px-5 py-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-[15px]" aria-hidden="true">{icon}</span>
          <div>
            <h3 className="text-[14px] font-semibold text-gray-800">{title}</h3>
            {note && <p className="text-[11.5px] text-gray-400">{note}</p>}
          </div>
        </div>
        {action}
      </header>
      <div className="px-5 py-4">{children}</div>
    </section>
  );
}

function AddLink({ onClick, children }) {
  return (
    <button type="button" onClick={onClick} className="rounded-full bg-brand-50 px-3 py-1.5 text-[12px] font-semibold text-brand-600 transition hover:bg-brand-100">
      {children}
    </button>
  );
}

const SECTIONS = [
  { id: 'basic', icon: '🏢', title: 'Party & Basic Information' },
  { id: 'billing', icon: '📍', title: 'Billing Address' },
  { id: 'contact', icon: '📞', title: 'Contact Details' },
  { id: 'tax', icon: '🧾', title: 'Tax & Compliance' },
  { id: 'msme', icon: '🏭', title: 'MSME Details' },
  { id: 'prop', icon: '👤', title: 'Proprietors / Partners' },
  { id: 'ship', icon: '🚚', title: 'Shipping Address' },
  { id: 'bank', icon: '🏦', title: 'Bank Details' },
  { id: 'biz', icon: '💼', title: 'Existing Business' },
  { id: 'kyc', icon: '🪪', title: 'KYC & Other Docs' },
  { id: 'cheque', icon: '🧾', title: 'Cheques Enclosed' },
  { id: 'remarks', icon: '📝', title: 'Remarks' },
];
const LIMIT_TEXT = { ship: 'Max 5 shipping addresses', cheque: 'Max 2 cheques' };

// New / Edit Vendor Requisition. `record` is null for a new one.
export default function VendorForm({ record, session, people, onBack, onSaved, notify }) {
  const [f, setF] = useState(() => (record ? vendorFromRecord(record) : emptyVendor()));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState('');
  const [remark, setRemark] = useState('');
  const [vendorCode, setVendorCode] = useState(record?.vendor_code || '');

  const isEdit = Boolean(record);
  const actions = record?.actions || {};
  // Only the creator edits, and only until the first approval (can_edit from the database).
  const readOnly = isEdit && !record.can_edit;
  const canDraft = !isEdit || ['Draft', 'New', 'Disapproved'].includes(record.status || 'Draft');
  const mine = isEdit && String(record.submitted_by_user_id) === String(session.me?.id);
  const missing = session.vendorMissingApprovers || [];
  const reg = f.gst_status === 'Registered';
  const msme = f.msme_registered === 'Yes';

  const set = (k, v) => {
    setF((s) => ({ ...s, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: false }));
  };
  const text = (k) => (e) => set(k, up(e.target.value));
  const raw = (k) => (e) => set(k, e.target.value);
  const cls = (k) => `${INP} ${errors[k] ? ERR : OK}`;

  const addRow = (key) => {
    if (MAX_ROWS[key] && f[key].length >= MAX_ROWS[key]) return notify(LIMIT_TEXT[key] || 'Row limit reached', 'error');
    set(key, [...f[key], { ...ROW[key] }]);
  };
  const editRow = (key) => (i, field, value) => set(key, f[key].map((r, j) => (j === i ? { ...r, [field]: value } : r)));
  const removeRow = (key) => (i) => set(key, f[key].filter((_, j) => j !== i));

  // How much of the required part is filled in.
  const progress = useMemo(() => {
    const need = ['vendor_group', 'category', 'party_name', 'email', 'gst_status', 'vendor_gst_category', 'pan', 'tds_type', 'tds_section',
      'billing_addr1', 'billing_city', 'billing_pin', 'billing_state', ...(reg ? ['gst_type', 'gst_no', 'gst_state'] : []),
      ...(msme ? ['msme_category', 'udyam_no', 'udyam_date'] : [])];
    const done = need.filter((k) => String(f[k] || '').trim()).length + (msme && f.msme_cert_image.b64 ? 1 : 0);
    return Math.round((done / (need.length + (msme ? 1 : 0))) * 100);
  }, [f, reg, msme]);

  function jump(id) {
    document.getElementById(`vf-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function save(status) {
    if (status === 'Submitted') {
      const v = validateVendor(f);
      setErrors(v.errors);
      if (!v.ok) {
        v.messages.forEach((m) => notify(m, 'error'));
        const first = SECTIONS.find((s) => (SECTION_FIELDS[s.id] || []).some((k) => v.errors[k]));
        if (first) jump(first.id);
        return;
      }
    }
    setBusy(status);
    try {
      const res = await saveApplication({ id: record?.id, data: vendorRecord(f), status });
      notify(status === 'Draft' ? 'Draft saved' : 'Vendor requisition submitted', 'success');
      // Submitted: stay on the request so the requester sees the approval stepper.
      onSaved(status === 'Submitted' ? res?.id ?? record?.id : null);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy('');
    }
  }

  async function act(kind) {
    setBusy(kind);
    try {
      if (kind === 'approve') {
        await approveApplication(record.id);
        notify('Approved', 'success');
      } else if (kind === 'disapprove') {
        await disapproveApplication(record.id, remark);
        notify('Disapproved — sent back to Draft', 'info');
      } else {
        await completeVendor(record.id, vendorCode);
        notify('Marked Complete', 'success');
      }
      onSaved(record.id);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy('');
    }
  }

  const peopleOptions = people.map((p) => ({ value: String(p.id), label: p.label }));

  return (
    <div className="pb-2">
      {isEdit && <div className="mb-4"><ApprovalStepper record={record} /></div>}

      {readOnly && (
        <div className="mb-4 rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-[13px] text-gray-600">
          👁 View only. {mine ? 'This request has been approved at a step, so it can no longer be edited.' : 'Only the person who created this request can edit it.'}
        </div>
      )}

      {!readOnly && missing.length > 0 && (
        <div className="mb-4 rounded-xl border border-warning-300 bg-warning-50 px-4 py-3 text-[13px] text-warning-800">
          No approver is set up for: {missing.join(', ')}. You can save a draft, but you cannot submit until the Super Admin adds them.
        </div>
      )}

      <div className="flex min-w-0 flex-col gap-4">
          <ReadOnly.Provider value={readOnly}>
          <fieldset disabled={readOnly} className="contents">
          <div className="scroll-mt-24" id="vf-basic">
            <Section icon="🏢" title="Party & Basic Information">
              <div className={GRID}>
                <F label="Party Type">
                  <input className={`${INP} ${OK} font-semibold !text-brand-600`} value="Vendor" disabled />
                </F>
                <F label="Group" req error={errors.vendor_group}>
                  <Select className={cls('vendor_group')} value={f.vendor_group} onChange={(v) => set('vendor_group', v)} options={VENDOR_GROUPS} />
                </F>
                <F label="Type of Enterprise">
                  <Select className={cls('enterprise_type')} value={f.enterprise_type} onChange={(v) => set('enterprise_type', v)} options={ENTERPRISE_TYPES} />
                </F>
                <F label="Category" req error={errors.category}>
                  <Select className={cls('category')} value={f.category} onChange={(v) => set('category', v)} options={VENDOR_CATS} />
                </F>
                <F label="Party Name" req error={errors.party_name} span={2}>
                  <input className={cls('party_name')} placeholder="Name of the firm" value={f.party_name} onChange={text('party_name')} />
                </F>
                <F label="Credit Days">
                  <input type="number" min="0" className={cls('credit_days')} value={f.credit_days} onChange={raw('credit_days')} />
                </F>
                <F label="Vendor Code" hint="Set by EDP on completion">
                  <input className={`${INP} ${OK}`} value={f.vendor_code} placeholder="Assigned on completion" disabled />
                </F>
                <F label="Associated Employee" span={2}>
                  <Select className={cls('associated_employee_id')} value={f.associated_employee_id} onChange={(v) => set('associated_employee_id', v)} options={peopleOptions} />
                </F>
              </div>
            </Section>
          </div>

          <div className="scroll-mt-24" id="vf-billing">
            <Section icon="📍" title="Billing Address">
              <div className={GRID}>
                <F label="Address Line 1" req error={errors.billing_addr1} span={2}>
                  <input className={cls('billing_addr1')} placeholder="Building, street" value={f.billing_addr1} onChange={text('billing_addr1')} />
                </F>
                <F label="Address Line 2" span={2}>
                  <input className={cls('billing_addr2')} placeholder="Area (optional)" value={f.billing_addr2} onChange={text('billing_addr2')} />
                </F>
                <F label="Address Line 3" span={2}>
                  <input className={cls('billing_addr3')} placeholder="Landmark (optional)" value={f.billing_addr3} onChange={text('billing_addr3')} />
                </F>
                <F label="City" req error={errors.billing_city}>
                  <input className={cls('billing_city')} placeholder="City" value={f.billing_city} onChange={text('billing_city')} />
                </F>
                <F label="Pincode" req error={errors.billing_pin}>
                  <input className={cls('billing_pin')} maxLength={6} placeholder="6 digits" value={f.billing_pin} onChange={(e) => set('billing_pin', e.target.value.replace(/\D/g, ''))} />
                </F>
                <F label="State" req error={errors.billing_state}>
                  <Select className={cls('billing_state')} value={f.billing_state} onChange={(v) => set('billing_state', v)} options={GST_STATES} />
                </F>
              </div>
            </Section>
          </div>

          <div className="scroll-mt-24" id="vf-contact">
            <Section icon="📞" title="Contact Details">
              <div className={GRID}>
                <F label="Contact Person">
                  <input className={cls('contact_person')} placeholder="Name" value={f.contact_person} onChange={text('contact_person')} />
                </F>
                <F label="Email ID" req error={errors.email} errorText="Valid email required">
                  <input type="email" className={cls('email')} placeholder="name@company.com" value={f.email} onChange={raw('email')} />
                </F>
                <F label="Mobile No.">
                  <input className={cls('mobile')} maxLength={15} placeholder="10 digits" value={f.mobile} onChange={(e) => set('mobile', e.target.value.replace(/\D/g, ''))} />
                </F>
                <F label="Alt. Mobile No.">
                  <input className={cls('alt_mobile')} maxLength={15} placeholder="Optional" value={f.alt_mobile} onChange={(e) => set('alt_mobile', e.target.value.replace(/\D/g, ''))} />
                </F>
                <F label="WhatsApp No.">
                  <input className={cls('whatsapp')} maxLength={15} placeholder="Optional" value={f.whatsapp} onChange={(e) => set('whatsapp', e.target.value.replace(/\D/g, ''))} />
                </F>
              </div>
            </Section>
          </div>

          <div className="scroll-mt-24" id="vf-tax">
            <Section icon="🧾" title="Tax & Compliance">
              <div className={GRID}>
                <F label="GST Status" req error={errors.gst_status}>
                  <Select className={cls('gst_status')} value={f.gst_status} onChange={(v) => set('gst_status', v)} options={['Registered', 'Unregistered', 'Not Applicable']} />
                </F>
                <F label="GST Type" req={reg} error={errors.gst_type}>
                  <Select className={cls('gst_type')} value={f.gst_type} onChange={(v) => set('gst_type', v)} options={['Regular', 'Composite']} />
                </F>
                <F label="Vendor GST Category" req error={errors.vendor_gst_category} span={2}>
                  <Select className={cls('vendor_gst_category')} value={f.vendor_gst_category} onChange={(v) => set('vendor_gst_category', v)} options={VENDOR_GST_CATEGORIES} />
                </F>
                <F label="GST No." req={reg} hint="State code + PAN + 1 + Z + 1" error={errors.gst_no} errorText="15 characters, e.g. 27AAAAA9999A1Z5">
                  <input className={cls('gst_no')} maxLength={15} placeholder="15 characters" value={f.gst_no} onChange={text('gst_no')} />
                </F>
                <F label="GST State" req={reg} error={errors.gst_state}>
                  <Select className={cls('gst_state')} value={f.gst_state} onChange={(v) => set('gst_state', v)} options={GST_STATES} />
                </F>
                <F label="PAN No." req hint="AAAAA9999A" error={errors.pan} errorText="Format AAAAA9999A">
                  <input className={cls('pan')} maxLength={10} placeholder="AAAAA9999A" value={f.pan} onChange={text('pan')} />
                </F>
                <F label="Vendor TDS Type" req error={errors.tds_type}>
                  <Select className={cls('tds_type')} value={f.tds_type} onChange={(v) => set('tds_type', v)} options={TDS_TYPES} />
                </F>
                <F label="TDS Section (WTax Name)" req error={errors.tds_section} span={2}>
                  <Select className={cls('tds_section')} value={f.tds_section} onChange={(v) => set('tds_section', v)} options={TDS_SECTIONS} />
                </F>
                <F label="PAN Card Image">
                  <ImagePicker compact title="Upload PAN" hint="JPG, PNG or PDF" icon="📄" value={f.pan_image} onChange={(v) => set('pan_image', v)} />
                </F>
                <F label="GST Certificate">
                  <ImagePicker compact title="Upload GST" hint="JPG, PNG or PDF" icon="📋" value={f.gst_image} onChange={(v) => set('gst_image', v)} />
                </F>
              </div>
            </Section>
          </div>

          <div className="scroll-mt-24" id="vf-msme">
            <Section icon="🏭" title="MSME Details">
              <div className={GRID}>
                <F label="Registered under MSME?" req>
                  <Segment value={f.msme_registered} options={['Yes', 'No', 'Unknown']} onChange={(v) => set('msme_registered', v)} />
                </F>
                {msme && (
                  <>
                    <F label="MSME Category" req error={errors.msme_category}>
                      <Select className={cls('msme_category')} value={f.msme_category} onChange={(v) => set('msme_category', v)} options={MSME_CATEGORIES} />
                    </F>
                    <F label="UDYAM Registration No." req error={errors.udyam_no} hint="UDYAM-XX-00-0000000">
                      <input className={cls('udyam_no')} placeholder="UDYAM-XX-00-0000000" value={f.udyam_no} onChange={text('udyam_no')} />
                    </F>
                    <F label="UDYAM Registration Date" req error={errors.udyam_date}>
                      <input type="date" className={cls('udyam_date')} value={f.udyam_date} onChange={raw('udyam_date')} />
                    </F>
                    <F label="MSME Certificate" req error={errors.msme_cert_image}>
                      <ImagePicker compact title="Upload Certificate" hint="JPG, PNG or PDF" icon="📄" value={f.msme_cert_image} onChange={(v) => set('msme_cert_image', v)} />
                    </F>
                  </>
                )}
              </div>
            </Section>
          </div>

          <div className="scroll-mt-24" id="vf-prop">
            <Section icon="👤" title="Proprietor / Partner / Karta / Member / Director" note="Optional" action={<AddLink onClick={() => addRow('prop')}>+ Add row</AddLink>}>
              <DynTable
                rows={f.prop}
                onChange={editRow('prop')}
                onRemove={removeRow('prop')}
                emptyText="No rows yet."
                cols={[
                  { key: 'name', head: 'Full Name', placeholder: 'Full name' },
                  { key: 'son_wife_of', head: 'Son / Wife of', placeholder: 'Father / Husband' },
                  { key: 'age', head: 'Age', placeholder: 'Age', type: 'number', min: 18, max: 99, width: 70 },
                  { key: 'designation', head: 'Designation', placeholder: 'Designation' },
                  { key: 'din_pan', head: 'DIN / PAN', placeholder: 'DIN / PAN' },
                  { key: 'share', head: 'Share %', placeholder: '%', type: 'number', min: 0, max: 100, width: 80 },
                ]}
              />
            </Section>
          </div>

          <div className="scroll-mt-24" id="vf-ship">
            <Section icon="🚚" title="Shipping Address" note="Optional · up to 5" action={<AddLink onClick={() => addRow('ship')}>+ Add address</AddLink>}>
              {f.ship.length === 0 && <p className="text-[12.5px] text-gray-400">No shipping address yet.</p>}
              <div className="flex flex-col gap-3">
                {f.ship.map((s, i) => {
                  const edit = (k, v) => editRow('ship')(i, k, v);
                  return (
                    <div key={i} className="relative rounded-xl border border-gray-100 bg-gray-50/60 p-4">
                      <div className="mb-3 flex items-center justify-between">
                        <p className="text-[12px] font-semibold text-gray-700">Address {i + 1}</p>
                        <button type="button" onClick={() => removeRow('ship')(i)} aria-label={`Remove address ${i + 1}`} className="rounded-full px-2 text-gray-400 hover:bg-error-50 hover:text-error-500">✕</button>
                      </div>
                      <div className={GRID}>
                        <F label="Address Line 1" span={2}><input className={`${INP} ${OK}`} value={s.addr1} onChange={(e) => edit('addr1', up(e.target.value))} /></F>
                        <F label="Address Line 2" span={2}><input className={`${INP} ${OK}`} value={s.addr2} onChange={(e) => edit('addr2', up(e.target.value))} /></F>
                        <F label="City"><input className={`${INP} ${OK}`} value={s.city} onChange={(e) => edit('city', up(e.target.value))} /></F>
                        <F label="Pincode"><input className={`${INP} ${OK}`} maxLength={6} value={s.pin} onChange={(e) => edit('pin', e.target.value.replace(/\D/g, ''))} /></F>
                        <F label="State"><Select className={`${INP} ${OK}`} value={s.state} onChange={(v) => edit('state', v)} options={GST_STATES} /></F>
                        <F label="GST No."><input className={`${INP} ${OK}`} maxLength={15} placeholder="Optional" value={s.gst} onChange={(e) => edit('gst', up(e.target.value))} /></F>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Section>
          </div>

          <div className="scroll-mt-24" id="vf-bank">
            <Section icon="🏦" title="Bank Details" note="Optional" action={<AddLink onClick={() => addRow('bank')}>+ Add bank</AddLink>}>
              <DynTable
                rows={f.bank}
                onChange={editRow('bank')}
                onRemove={removeRow('bank')}
                emptyText="No bank added yet."
                cols={[
                  { key: 'bank_name', head: 'Bank Name', placeholder: 'Bank name' },
                  { key: 'account_no', head: 'Account No.', placeholder: 'Account no.' },
                  { key: 'ifsc', head: 'IFSC', placeholder: 'IFSC' },
                  { key: 'account_type', head: 'Type', placeholder: 'Savings / Current' },
                  { key: 'account_name', head: 'Account Name', placeholder: 'Account name' },
                  { key: 'address', head: 'Branch Address', placeholder: 'Branch address' },
                ]}
              />
            </Section>
          </div>

          <div className="scroll-mt-24" id="vf-biz">
            <Section icon="💼" title="Details of Existing Business">
              <div className={GRID}>
                <F label="Nature of Business" span={4}>
                  <textarea rows={2} className={`${INP} ${OK} h-auto resize-none py-2`} placeholder="What the vendor does" value={f.biz_nature} onChange={text('biz_nature')} />
                </F>
                <F label="Date of Starting">
                  <input type="date" className={cls('biz_date')} value={f.biz_date} onChange={(e) => setF((s) => ({ ...s, biz_date: e.target.value, biz_year: e.target.value ? e.target.value.slice(0, 4) : s.biz_year }))} />
                </F>
                <F label="Year of Starting">
                  <input className={cls('biz_year')} maxLength={4} placeholder="YYYY" value={f.biz_year} onChange={(e) => set('biz_year', e.target.value.replace(/\D/g, ''))} />
                </F>
                <F label="Area of Godown (Sq.Ft.)">
                  <input type="number" step="0.01" className={cls('godown_area')} placeholder="0.00" value={f.godown_area} onChange={raw('godown_area')} />
                </F>
                <div className="hidden lg:block" />
                <F label="Shop"><Segment value={f.shop_type} options={['Rented', 'Owned']} onChange={(v) => set('shop_type', v)} /></F>
                <F label="Godown"><Segment value={f.godown_type} options={['Rented', 'Owned']} onChange={(v) => set('godown_type', v)} /></F>
                <F label="Residence"><Segment value={f.residence_type} options={['Rented', 'Owned']} onChange={(v) => set('residence_type', v)} /></F>
              </div>
            </Section>
          </div>

          <div className="scroll-mt-24" id="vf-kyc">
            <Section icon="🪪" title="KYC and Other Docs" note="Optional">
              <div className={GRID}>
                <F label="Aadhar"><ImagePicker compact title="Upload Aadhar" hint="JPG, PNG or PDF" value={f.kyc_aadhar_image} onChange={(v) => set('kyc_aadhar_image', v)} /></F>
                <F label="Other document 1"><ImagePicker compact title="Upload file" hint="JPG, PNG or PDF" value={f.kyc_other1_image} onChange={(v) => set('kyc_other1_image', v)} /></F>
                <F label="Other document 2"><ImagePicker compact title="Upload file" hint="JPG, PNG or PDF" value={f.kyc_other2_image} onChange={(v) => set('kyc_other2_image', v)} /></F>
              </div>
            </Section>
          </div>

          <div className="scroll-mt-24" id="vf-cheque">
            <Section icon="🧾" title="Cheques Enclosed" note="Optional · up to 2" action={<AddLink onClick={() => addRow('cheque')}>+ Add cheque</AddLink>}>
              <DynTable
                rows={f.cheque}
                onChange={editRow('cheque')}
                onRemove={removeRow('cheque')}
                emptyText="No cheque added yet."
                cols={[
                  { key: 'cheque_no', head: 'Cheque No.', placeholder: 'Cheque no.' },
                  { key: 'bank_name', head: 'Bank Name', placeholder: 'Bank name' },
                  {
                    key: 'img',
                    head: 'Cheque Image',
                    render: (r, i) => (
                      <ImagePicker
                        compact
                        title="Upload image"
                        hint="JPG, PNG or PDF"
                        icon="🖼"
                        value={{ b64: r.img_b64, name: r.img_name }}
                        onChange={(v) => set('cheque', f.cheque.map((c, j) => (j === i ? { ...c, img_b64: v.b64, img_name: v.name } : c)))}
                      />
                    ),
                  },
                ]}
              />
            </Section>
          </div>

          <div className="scroll-mt-24" id="vf-remarks">
            <Section icon="📝" title="Remarks" note="Optional">
              <textarea rows={2} className={`${INP} ${OK} h-auto resize-none py-2`} placeholder="Anything the approvers should know" value={f.remarks} onChange={text('remarks')} />
            </Section>
          </div>
          </fieldset>
          </ReadOnly.Provider>

          {isEdit && (actions.approve || actions.disapprove || actions.complete) && (
            <section className="rounded-2xl border border-brand-300 bg-brand-25 px-4 py-3">
              <h3 className="mb-2 text-[13.5px] font-semibold text-brand-700">{actions.complete ? 'EDP: add the Vendor Code' : 'Accounts approval'}</h3>
              {/* 3 columns: the inputs take 2, the buttons sit in the third on the right. */}
              <div className="grid grid-cols-1 items-center gap-3 md:grid-cols-3">
                {actions.complete && (
                  <input className={`${INP} ${OK}`} maxLength={30} placeholder="Vendor Code *" value={vendorCode} onChange={(e) => setVendorCode(up(e.target.value))} />
                )}
                <input className={`${INP} ${OK} ${actions.complete ? '' : 'md:col-span-2'}`} placeholder="Remark (optional)" value={remark} onChange={(e) => setRemark(up(e.target.value))} />
                <div className="flex flex-wrap justify-end gap-2">
                  {actions.approve && <Button size="sm" className="!bg-success-600 hover:!bg-success-700" onClick={() => act('approve')} isLoading={busy === 'approve'} disabled={Boolean(busy)}>✓ Approve</Button>}
                  {actions.complete && <Button size="sm" onClick={() => act('complete')} isLoading={busy === 'complete'} disabled={Boolean(busy)}>✔ Complete</Button>}
                  {actions.disapprove && <Button size="sm" variant="danger" onClick={() => act('disapprove')} isLoading={busy === 'disapprove'} disabled={Boolean(busy)}>✗ Reject</Button>}
                  <Button size="sm" variant="secondary" onClick={onBack} disabled={Boolean(busy)}>Cancel</Button>
                </div>
              </div>
            </section>
          )}
      </div>

      {/* Sticky actions (an approver uses the approval box instead) */}
      {!(readOnly && (actions.approve || actions.disapprove || actions.complete)) && (
      <div className="sticky bottom-4 z-20 mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white/90 px-4 py-3 shadow-theme-lg backdrop-blur">
        <div className={`flex min-w-[160px] items-center gap-3 ${readOnly ? 'invisible' : ''}`}>
          <div className="h-1.5 w-24 overflow-hidden rounded-full bg-gray-100">
            <div className="h-full rounded-full bg-brand-500 transition-all duration-500" style={{ width: `${progress}%` }} />
          </div>
          <p className="text-[12.5px] text-gray-500"><span className="font-semibold text-gray-800">{progress}%</span> required filled</p>
        </div>
        <div className="ml-auto flex gap-2">
          <Button variant="secondary" size="sm" onClick={onBack} disabled={Boolean(busy)}>{readOnly ? '← Back' : 'Cancel'}</Button>
          {!readOnly && canDraft && <Button variant="secondary" size="sm" onClick={() => save('Draft')} isLoading={busy === 'Draft'} disabled={Boolean(busy)}>Save Draft</Button>}
          {!readOnly && <Button size="sm" onClick={() => save('Submitted')} isLoading={busy === 'Submitted'} disabled={Boolean(busy)}>{isEdit && record.status === 'Submitted' ? 'Save & Resubmit' : 'Submit for Approval'}</Button>}
        </div>
      </div>
      )}
    </div>
  );
}
