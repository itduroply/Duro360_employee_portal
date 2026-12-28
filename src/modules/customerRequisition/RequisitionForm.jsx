import { useState } from 'react';
import Button from '../../components/common/Button.jsx';
import { CUSTOMER_CATS, CONSTITUTIONS, GST_STATES, MARKETS, OFFICE_USE_STATUSES, SELLING_BRANCHES, STEP_NAME, ZONES, statusText } from './lib/constants.js';
import { ROW, MAX_ROWS, emptyForm, formFromRecord, paymentTermsText, recordFromForm, validate } from './lib/formModel.js';
import { approveApplication, completeApplication, disapproveApplication, saveApplication } from './api/cvrApi.js';
import ApprovalStepper from './ApprovalStepper.jsx';
import { AREA, AddButton, Card, Check, DynTable, FIELD, FIELD_ERR, FIELD_OK, Field, ImagePicker, Pill, RadioRow, ReadOnly, up } from './ui.jsx';
import OfficeUseSection from './OfficeUseSection.jsx';

const ROW_LIMIT_TEXT = { sig: 'Max 5 signatories', ship: 'Max 5 shipping addresses', cheque: 'Max 2 cheques', ref: 'Max 3 references' };

// The New / Edit Application screen. `record` is null for a new application.
export default function RequisitionForm({ record, session, people, onBack, onSaved, onPrint, onExcel, notify }) {
  const { me, isSuperAdmin } = session;
  const [f, setF] = useState(() => (record ? formFromRecord(record) : emptyForm(me.id)));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState('');
  const [remark, setRemark] = useState('');

  const isEdit = Boolean(record);
  const isC = f.party_type === 'Customer';
  // Worked out by the database for this person and this record's current step.
  const actions = record?.actions || {};
  // Only the creator edits, and only until the first approval (can_edit from the database).
  const readOnly = isEdit && !record.can_edit;
  // A submitted request is changed with Submit; only Draft can be saved as Draft.
  const canDraft = !isEdit || ['Draft', 'New', 'Disapproved'].includes(record.status || 'Draft');
  // EDP types the ERP Code when it marks the request Complete.
  const showErp = isEdit && Boolean(actions.complete);
  const showOfficeUse = isEdit && OFFICE_USE_STATUSES.includes(record.status || '');

  const set = (k, v) => {
    setF((s) => ({ ...s, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: false }));
  };
  const text = (k) => (e) => set(k, up(e.target.value));
  const raw = (k) => (e) => set(k, e.target.value);
  const cls = (k) => `${FIELD} ${errors[k] ? FIELD_ERR : FIELD_OK}`;

  // Repeating tables
  const addRow = (key) => {
    if (MAX_ROWS[key] && f[key].length >= MAX_ROWS[key]) return notify(ROW_LIMIT_TEXT[key], 'error');
    set(key, [...f[key], { ...ROW[key] }]);
  };
  const editRow = (key) => (i, field, value) => set(key, f[key].map((r, j) => (j === i ? { ...r, [field]: value } : r)));
  const removeRow = (key) => (i) => set(key, f[key].filter((_, j) => j !== i));

  // Field rules from the HTML
  const onZone = (zone) => setF((s) => ({ ...s, zone, market_name: '', cluster_name: '' }));
  const onMarket = (market) => setF((s) => ({ ...s, market_name: market, cluster_name: '' }));
  const onPaymentTerms = (v) => setF((s) => ({ ...s, payment_terms_type: v, credit_limit: '0', credit_days: '0' }));
  const onBizDate = (d) => setF((s) => ({ ...s, biz_date: d, biz_year: d ? d.slice(0, 4) : s.biz_year }));

  async function save(status) {
    if (status === 'Submitted') {
      const v = validate(f);
      setErrors(v.errors);
      if (!v.ok) {
        v.messages.forEach((m) => notify(m, 'error'));
        return;
      }
    }
    setBusy(status);
    try {
      const res = await saveApplication({ id: record?.id, data: recordFromForm(f), status });
      notify(status === 'Draft' ? 'Draft saved successfully' : 'Application submitted successfully', 'success');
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
        notify('Approved successfully', 'success');
      } else if (kind === 'disapprove') {
        await disapproveApplication(record.id, remark);
        notify('Disapproved — sent back to Draft', 'info');
      } else {
        await completeApplication(record.id, f.erp_code);
        notify('Approved successfully', 'success');
      }
      onSaved(record.id);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy('');
    }
  }

  const markets = MARKETS[f.zone] || [];
  const termsText = paymentTermsText(f);

  return (
    <div className="flex flex-col gap-4">
      {/* Top bar */}
      <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white/95 px-4 py-3 shadow-theme-xs backdrop-blur">
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="secondary" size="sm" onClick={onBack}>← Back</Button>
          <h2 className="text-base font-semibold text-gray-800">{!isEdit ? 'New Application' : readOnly ? 'View Application' : 'Edit Application'}</h2>
          {record?.app_number && <span className="rounded-md bg-brand-50 px-2 py-0.5 font-mono text-theme-xs font-semibold text-brand-700">{record.app_number}</span>}
          {isEdit && <Pill status={record.status} label={statusText(record.status, record.party_type)} />}
        </div>
        <div className="flex flex-wrap gap-2">
          {!readOnly && canDraft && <Button variant="secondary" size="sm" onClick={() => save('Draft')} isLoading={busy === 'Draft'} disabled={Boolean(busy)}>Save Draft</Button>}
          {isEdit && <Button variant="secondary" size="sm" onClick={() => onPrint(record.id)}>⎙ Print</Button>}
          {isEdit && <Button variant="secondary" size="sm" className="!text-success-600" onClick={() => onExcel(record.id)}>⬇ Excel</Button>}
          {!readOnly && <Button size="sm" onClick={() => save('Submitted')} isLoading={busy === 'Submitted'} disabled={Boolean(busy)}>{isEdit && record.status === 'Submitted' ? 'Save & Resubmit' : 'Submit Application'}</Button>}
        </div>
      </div>

      {isEdit && <ApprovalStepper record={record} />}

      {readOnly && (
        <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-theme-sm text-gray-600">
          👁 View only. {String(record.submitted_by_user_id) === String(me.id)
            ? 'This request has been approved at a step, so it can no longer be edited.'
            : 'Only the person who created this request can edit it.'}
        </div>
      )}

      {!readOnly && session.missingApprovers?.length > 0 && (
        <div className="rounded-xl border border-warning-500 bg-warning-50 p-3 text-theme-sm text-gray-700">
          No approver is set up for: {session.missingApprovers.join(', ')}. You can save a draft, but you cannot submit until the Super Admin adds them.
        </div>
      )}

      <ReadOnly.Provider value={readOnly}>
      <fieldset disabled={readOnly} className="contents">
      {/* 1. Party & Basic */}
      <Card num="1" title="Party & Basic Information">
        <div className="mb-3.5 grid grid-cols-1 gap-4 md:grid-cols-3">
          <Field label="Category" req error={errors.category}>
            <select className={cls('category')} value={f.category} onChange={raw('category')}>
              <option value="">— Select —</option>
              {CUSTOMER_CATS.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </Field>
          <Field label="Party Name" req error={errors.party_name}>
            <input className={cls('party_name')} placeholder="Name of the firm (UPPER CASE)" value={f.party_name} onChange={text('party_name')} />
          </Field>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Field label="Constitution of Firm" req error={errors.constitution}>
            <select className={cls('constitution')} value={f.constitution} onChange={raw('constitution')}>
              <option value="">— Select —</option>
              {CONSTITUTIONS.map((o) => <option key={o}>{o}</option>)}
            </select>
          </Field>
          {f.constitution === 'Others' && (
            <Field label="Specify Constitution" req>
              <input className={cls('constitution_other')} placeholder="Specify…" value={f.constitution_other} onChange={text('constitution_other')} />
            </Field>
          )}
          <Field label="Selling Branch" req={isC}>
            <select className={cls('selling_branch_id')} value={f.selling_branch_id} onChange={raw('selling_branch_id')}>
              <option value="">— Select Branch —</option>
              {SELLING_BRANCHES.map((o) => <option key={o}>{o}</option>)}
            </select>
          </Field>
        </div>
      </Card>

      {/* 1b. Area / District */}
      <Card num="1b" title="Area / District Details">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Field label="Area or District for which Dealership is applied" req className="md:col-span-2">
            <input className={cls('dealership_area')} placeholder="e.g. South Delhi, Gurugram, Patna East" value={f.dealership_area} onChange={text('dealership_area')} />
          </Field>
          <Field label="State">
            <select className={cls('dealership_state')} value={f.dealership_state} onChange={raw('dealership_state')}>
              <option value="">— Select —</option>
              {GST_STATES.map((o) => <option key={o}>{o}</option>)}
            </select>
          </Field>
        </div>
      </Card>

      {/* 2. Zone / Market / Cluster */}
      <Card num="2" title="Zone, Market & Territory">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <Field label="Zone" req={isC} error={errors.zone}>
            <select className={cls('zone')} value={f.zone} onChange={(e) => onZone(e.target.value)}>
              <option value="">— Select Zone —</option>
              {ZONES.map((o) => <option key={o}>{o}</option>)}
            </select>
          </Field>
          <Field label="Market Name" req={isC} error={errors.market_name}>
            <select className={cls('market_name')} value={f.market_name} onChange={(e) => onMarket(e.target.value)}>
              <option value="">{f.zone ? '— Select Market —' : '— Select Zone First —'}</option>
              {markets.map((o) => <option key={o}>{o}</option>)}
              {f.market_name && !markets.includes(f.market_name) && <option>{f.market_name}</option>}
            </select>
          </Field>
          <Field label="Cluster Name" req={isC} error={errors.cluster_name}>
            {/* The HTML has no cluster list yet: the market itself is the only (default) cluster. */}
            <select className={cls('cluster_name')} value={f.cluster_name} onChange={raw('cluster_name')}>
              <option value="">{f.market_name ? '— Select Cluster —' : '— Select Market First —'}</option>
              {f.market_name && <option value={f.market_name}>{f.market_name} (default cluster)</option>}
              {f.cluster_name && f.cluster_name !== f.market_name && <option>{f.cluster_name}</option>}
            </select>
          </Field>
        </div>
      </Card>

      {/* 3. Billing */}
      <Card num="3" title="Billing Address">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Field label="Address Line 1" req={isC} error={errors.billing_addr1} className="md:col-span-3">
            <input className={cls('billing_addr1')} placeholder="Address line 1 (UPPER CASE)" value={f.billing_addr1} onChange={text('billing_addr1')} />
          </Field>
          <Field label="Address Line 2" className="md:col-span-3">
            <input className={cls('billing_addr2')} placeholder="Address line 2 (optional)" value={f.billing_addr2} onChange={text('billing_addr2')} />
          </Field>
          <Field label="Address Line 3" className="md:col-span-3">
            <input className={cls('billing_addr3')} placeholder="Address line 3 (optional)" value={f.billing_addr3} onChange={text('billing_addr3')} />
          </Field>
          <Field label="City" req={isC} error={errors.billing_city}>
            <input className={cls('billing_city')} placeholder="City" value={f.billing_city} onChange={text('billing_city')} />
          </Field>
          <Field label="Pincode" req={isC} error={errors.billing_pin}>
            <input className={cls('billing_pin')} maxLength={6} placeholder="PIN Code" value={f.billing_pin} onChange={text('billing_pin')} />
          </Field>
          <Field label="State" req={isC} error={errors.billing_state}>
            <select className={cls('billing_state')} value={f.billing_state} onChange={raw('billing_state')}>
              <option value="">— Select —</option>
              {GST_STATES.map((o) => <option key={o}>{o}</option>)}
            </select>
          </Field>
        </div>
      </Card>

      {/* 4. Contact */}
      <Card num="4" title="Contact Details">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Field label="Contact Person" req={isC} error={errors.contact_person} errorText="Required">
            <input className={cls('contact_person')} placeholder="Contact person name" value={f.contact_person} onChange={text('contact_person')} />
          </Field>
          <Field label="Email ID" req hint="Note: Email should NOT be in upper case" error={errors.email} errorText="Valid email required">
            <input type="email" className={cls('email')} placeholder="email@example.com" value={f.email} onChange={raw('email')} />
          </Field>
          <Field label="Mobile No." req={isC} error={errors.mobile} errorText="Min 10 digits required">
            <input className={cls('mobile')} maxLength={15} placeholder="10+ digit mobile (digits only)" value={f.mobile} onChange={text('mobile')} />
          </Field>
          <Field label="Alt. Mobile No.">
            <input className={cls('alt_mobile')} maxLength={15} placeholder="Alternate mobile (optional)" value={f.alt_mobile} onChange={text('alt_mobile')} />
          </Field>
          <Field label="WhatsApp No.">
            <input className={cls('whatsapp')} maxLength={15} placeholder="WhatsApp number (optional)" value={f.whatsapp} onChange={text('whatsapp')} />
          </Field>
        </div>
      </Card>

      {/* 5. Tax & Compliance */}
      <Card num="5" title="Tax & Compliance">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Field label="GST Type" req error={errors.gst_type}>
            <select className={cls('gst_type')} value={f.gst_type} onChange={raw('gst_type')}>
              <option value="">— Select —</option>
              <option>Regular</option>
              <option>Composite</option>
            </select>
          </Field>
          <Field label="GST Status" req error={errors.gst_status}>
            <select className={cls('gst_status')} value={f.gst_status} onChange={raw('gst_status')}>
              <option value="">— Select —</option>
              <option>Registered</option>
              <option>Unregistered</option>
              <option>Not Applicable</option>
            </select>
          </Field>
          <Field label="GST No." req={f.gst_status === 'Registered'} hint="Format: 2-digit state code + PAN + 1 + Z + 1" error={errors.gst_no} errorText="Invalid GST format">
            <input className={cls('gst_no')} maxLength={15} placeholder="15-char GST number" value={f.gst_no} onChange={text('gst_no')} />
          </Field>
          <Field label="GST State" req error={errors.gst_state}>
            <select className={cls('gst_state')} value={f.gst_state} onChange={raw('gst_state')}>
              <option value="">— Select —</option>
              {GST_STATES.map((o) => <option key={o}>{o}</option>)}
            </select>
          </Field>
          <Field label="PAN No." req hint="5 Alpha + 4 Digits + 1 Alpha (UPPER CASE)" error={errors.pan} errorText="Invalid PAN format">
            <input className={cls('pan')} maxLength={10} placeholder="AAAAA9999A" value={f.pan} onChange={text('pan')} />
          </Field>
          <div className="hidden md:block" />
          <Field label={<>PAN Card Image <span className="normal-case text-gray-400">(Optional)</span></>}>
            <ImagePicker title="Upload PAN Card" icon="📄" value={f.pan_image} onChange={(v) => set('pan_image', v)} />
          </Field>
          <Field label={<>GST Certificate Image <span className="normal-case text-gray-400">(Optional)</span></>}>
            <ImagePicker title="Upload GST Certificate" icon="📋" value={f.gst_image} onChange={(v) => set('gst_image', v)} />
          </Field>
        </div>
      </Card>

      {isC && (
        <>
          {/* 6. Customer Details */}
          <Card num="6" title="Customer Details">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {f.category.includes('Sub Dealer') && (
                <Field label={<>Dealer Code <span className="normal-case text-gray-400">(Sub Dealer)</span></>}>
                  <input className={cls('dealer_code')} placeholder="Dealer code for validation" value={f.dealer_code} onChange={text('dealer_code')} />
                </Field>
              )}
              <Field label="Terms of Payment" req>
                <select className={cls('payment_terms_type')} value={f.payment_terms_type} onChange={(e) => onPaymentTerms(e.target.value)}>
                  <option value="">NON-APD</option>
                  <option value="APD">APD</option>
                </select>
              </Field>
              <Field label="Sales Person" req error={errors.sales_person_id}>
                <select className={cls('sales_person_id')} value={f.sales_person_id} onChange={raw('sales_person_id')}>
                  <option value="">— Select —</option>
                  {people.map((p) => <option key={p.id} value={String(p.id)}>{p.label}</option>)}
                </select>
              </Field>
              {f.payment_terms_type !== 'APD' && (
                <>
                  <Field label="Credit Limit (Rs.)">
                    <input type="number" min="0" className={cls('credit_limit')} value={f.credit_limit} onChange={raw('credit_limit')} />
                  </Field>
                  <Field label="Credit Days">
                    <input type="number" min="0" className={cls('credit_days')} value={f.credit_days} onChange={raw('credit_days')} />
                  </Field>
                </>
              )}
            </div>
          </Card>

          {/* 7. Proprietors */}
          <Card num="7" title="Proprietor / Partner / Karta / Member / Director" action={<AddButton onClick={() => addRow('prop')}>+ Add Row</AddButton>}>
            <DynTable
              rows={f.prop}
              onChange={editRow('prop')}
              onRemove={removeRow('prop')}
              cols={[
                { key: 'name', head: 'Full Name *', placeholder: 'Full name' },
                { key: 'son_wife_of', head: 'Son of / Wife of', placeholder: 'Father / Husband name' },
                { key: 'age', head: 'Age', placeholder: 'Age', type: 'number', min: 18, max: 99, width: 80 },
                { key: 'designation', head: 'Designation *', placeholder: 'Designation' },
                { key: 'din_pan', head: 'DIN / PAN *', placeholder: 'DIN / PAN' },
                { key: 'share', head: 'Share in Business (%)', placeholder: '%', type: 'number', min: 0, max: 100, width: 90 },
                { key: 'specimen_signature', head: 'Specimen Signature', placeholder: 'Sign description / initials' },
              ]}
            />
            <p className="mt-2 text-[11px] text-gray-400">Minimum one row required.</p>
          </Card>

          {/* 8. Authorized Signatories */}
          <Card num="8" title="Authorized Signatories" note="(Optional · max 5)" action={<AddButton onClick={() => addRow('sig')}>+ Add Row</AddButton>}>
            <DynTable
              rows={f.sig}
              onChange={editRow('sig')}
              onRemove={removeRow('sig')}
              cols={[
                { key: 'name', head: 'Full Name *', placeholder: 'Full name' },
                { key: 'capacity', head: 'Capacity *', placeholder: 'Capacity/Role' },
                { key: 'signature', head: 'Specimen Signature *', placeholder: 'Signature reference' },
              ]}
            />
          </Card>

          {/* 9. Shipping */}
          <Card num="9" title="Shipping Address" note="(Customer only · max 5)" action={<AddButton onClick={() => addRow('ship')}>+ Add Address</AddButton>}>
            {f.ship.length === 0 && <p className="text-theme-xs text-gray-400">No shipping addresses added yet.</p>}
            <div className="flex flex-col gap-3">
              {f.ship.map((s, i) => {
                const edit = (k, v) => editRow('ship')(i, k, v);
                return (
                  <div key={i} className="relative rounded-xl border border-gray-200 bg-gray-50/50 p-4">
                    <p className="mb-3 text-theme-xs font-semibold text-gray-700">Shipping Address {i + 1}</p>
                    <button type="button" onClick={() => removeRow('ship')(i)} aria-label={`Remove shipping address ${i + 1}`} className="absolute right-3 top-3 rounded-md px-2 py-0.5 text-error-500 hover:bg-error-50">✕</button>
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      <Field label="Address Line 1" className="md:col-span-2"><input className={`${FIELD} ${FIELD_OK}`} placeholder="Line 1" value={s.addr1} onChange={(e) => edit('addr1', up(e.target.value))} /></Field>
                      <Field label="Address Line 2" className="md:col-span-2"><input className={`${FIELD} ${FIELD_OK}`} placeholder="Line 2 (optional)" value={s.addr2} onChange={(e) => edit('addr2', up(e.target.value))} /></Field>
                      <Field label="Address Line 3" className="md:col-span-2"><input className={`${FIELD} ${FIELD_OK}`} placeholder="Line 3 (optional)" value={s.addr3} onChange={(e) => edit('addr3', up(e.target.value))} /></Field>
                      <Field label="City"><input className={`${FIELD} ${FIELD_OK}`} placeholder="City" value={s.city} onChange={(e) => edit('city', up(e.target.value))} /></Field>
                      <Field label="Pincode"><input className={`${FIELD} ${FIELD_OK}`} maxLength={6} placeholder="PIN" value={s.pin} onChange={(e) => edit('pin', up(e.target.value))} /></Field>
                      <Field label="State">
                        <select className={`${FIELD} ${FIELD_OK}`} value={s.state} onChange={(e) => edit('state', e.target.value)}>
                          <option value="">— Select —</option>
                          {GST_STATES.map((o) => <option key={o}>{o}</option>)}
                          {s.state && !GST_STATES.includes(s.state) && <option>{s.state}</option>}
                        </select>
                      </Field>
                      <Field label="GST No."><input className={`${FIELD} ${FIELD_OK}`} maxLength={15} placeholder="GST (optional)" value={s.gst} onChange={(e) => edit('gst', up(e.target.value))} /></Field>
                      <Field label="Email ID"><input type="email" className={`${FIELD} ${FIELD_OK}`} placeholder="Email (optional)" value={s.email} onChange={(e) => edit('email', e.target.value)} /></Field>
                      <Field label="Mobile No."><input className={`${FIELD} ${FIELD_OK}`} maxLength={15} placeholder="Mobile (optional)" value={s.mobile} onChange={(e) => edit('mobile', up(e.target.value))} /></Field>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </>
      )}

      {/* 10. Bank */}
      <Card num="10" title="Bank Details" note="(Both · Optional)" action={<AddButton onClick={() => addRow('bank')}>+ Add Bank</AddButton>}>
        <DynTable
          rows={f.bank}
          onChange={editRow('bank')}
          onRemove={removeRow('bank')}
          cols={[
            { key: 'bank_name', head: 'Bank Name *', placeholder: 'Bank name' },
            { key: 'account_no', head: 'Account No. *', placeholder: 'Account no.' },
            { key: 'ifsc', head: 'IFSC *', placeholder: 'IFSC' },
            { key: 'account_type', head: 'Acc. Type', placeholder: 'Savings/Current' },
            { key: 'account_name', head: 'Acc. Name', placeholder: 'Account name' },
            { key: 'address', head: 'Address', placeholder: 'Branch address' },
          ]}
        />
      </Card>

      {isC && (
        <>
          {/* 12. Existing Business */}
          <Card num="12" title="Details of Existing Business">
            <div className="mb-3.5 grid grid-cols-1 gap-4 md:grid-cols-3">
              <Field label="Nature of Business" req className="md:col-span-3">
                <textarea rows={3} className={`${AREA} ${FIELD_OK}`} placeholder="Describe nature of business…" value={f.biz_nature} onChange={text('biz_nature')} />
              </Field>
              <Field label="Date of Starting">
                <input type="date" className={cls('biz_date')} value={f.biz_date} onChange={(e) => onBizDate(e.target.value)} />
              </Field>
              <Field label="Year of Starting" req>
                <input className={cls('biz_year')} maxLength={4} placeholder="YYYY" value={f.biz_year} onChange={text('biz_year')} />
              </Field>
              <Field label="Area of Godown (Sq.Ft.)">
                <input type="number" step="0.01" className={cls('godown_area')} placeholder="0.00" value={f.godown_area} onChange={raw('godown_area')} />
              </Field>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <Field label="Shop" req><RadioRow name="shop_t" value={f.shop_type} options={['Rented', 'Owned']} onChange={(v) => set('shop_type', v)} /></Field>
              <Field label="Godown" req><RadioRow name="godown_t" value={f.godown_type} options={['Rented', 'Owned']} onChange={(v) => set('godown_type', v)} /></Field>
              <Field label="Residence" req><RadioRow name="res_t" value={f.residence_type} options={['Rented', 'Owned']} onChange={(v) => set('residence_type', v)} /></Field>
            </div>
          </Card>
        </>
      )}

      {/* 12a. Expected Brands */}
      <Card num="12a" title="Expected Brands to be Dealt In">
        <div className="flex flex-wrap items-center gap-5">
          <Check label="Duro" checked={f.exp_brand_duro} onChange={(v) => set('exp_brand_duro', v)} />
          <Check label="Tower" checked={f.exp_brand_tower} onChange={(v) => set('exp_brand_tower', v)} />
          <Check label="NTD" checked={f.exp_brand_ntd} onChange={(v) => set('exp_brand_ntd', v)} />
          <Check label="Other" checked={f.exp_brand_other} onChange={(v) => set('exp_brand_other', v)} />
          <input className={`${FIELD} ${FIELD_OK} min-w-[150px] flex-1`} placeholder="Specify other brand" value={f.exp_brand_other_name} onChange={text('exp_brand_other_name')} />
        </div>
      </Card>

      {isC && (
        <>
          {/* 13. Other Plywood Brands */}
          <Card num="13" title="Other Plywood Brands" note="(Customer · Optional)" action={<AddButton onClick={() => addRow('brand')}>+ Add Brand</AddButton>}>
            <DynTable
              rows={f.brand}
              onChange={editRow('brand')}
              onRemove={removeRow('brand')}
              cols={[
                { key: 'brand', head: 'Brand Name * (60c)', placeholder: 'Brand name', maxLength: 60 },
                { key: 'since_when', head: 'Since When * (20c)', placeholder: 'Since when', maxLength: 20 },
                { key: 'monthly_sale', head: 'Avg Monthly Sale (₹) *', placeholder: 'Amount ₹', type: 'number' },
              ]}
            />
          </Card>

          {/* 14. Other Stockists */}
          <Card num="14" title="Other Stockists / Dealers in Area" note="(Customer · Optional)" action={<AddButton onClick={() => addRow('stock')}>+ Add Row</AddButton>}>
            <DynTable
              rows={f.stock}
              onChange={editRow('stock')}
              onRemove={removeRow('stock')}
              cols={[
                { key: 'firm_name', head: 'Firm Name *', placeholder: 'Firm name' },
                { key: 'address', head: 'Address (200c)', placeholder: 'Address (optional)', maxLength: 200 },
                { key: 'brand', head: 'Brand/Company * (60c)', placeholder: 'Brand/Company', maxLength: 60 },
                { key: 'monthly_sale', head: 'Avg Monthly Sale (₹)', placeholder: 'Amount ₹ (opt.)', type: 'number' },
              ]}
            />
          </Card>
        </>
      )}

      {/* 15. Additional Info */}
      <Card num="15" title="Additional Information">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {isC && (
            <Field label="Expected Business in FY (₹)">
              <input type="number" className={cls('expected_business')} placeholder="Amount" value={f.expected_business} onChange={raw('expected_business')} />
            </Field>
          )}
          <Field label="Terms of Payment">
            <div className="flex h-10 items-center rounded-lg border border-gray-200 bg-gray-50 px-3 text-theme-sm text-gray-600">{termsText || '—'}</div>
          </Field>
          {isC && (
            <>
              <Field label="Capacity to Invest in Products (Lacs)">
                <input type="number" className={cls('capacity_invest')} value={f.capacity_invest} onChange={raw('capacity_invest')} />
              </Field>
              <Field label="Total Capacity to Invest (Lacs)">
                <input type="number" className={cls('total_invest')} value={f.total_invest} onChange={raw('total_invest')} />
              </Field>
            </>
          )}
          <Field label="Convicted / Insolvent?">
            <RadioRow name="convicted" value={f.convicted} options={['Yes', 'No']} onChange={(v) => set('convicted', v)} />
          </Field>
        </div>
      </Card>

      {isC && (
        /* 16. Cheques */
        <Card num="16" title="Cheques Enclosed" note="(Customer · max 2)" action={<AddButton onClick={() => addRow('cheque')}>+ Add Cheque</AddButton>}>
          <DynTable
            rows={f.cheque}
            onChange={editRow('cheque')}
            onRemove={removeRow('cheque')}
            cols={[
              { key: 'cheque_no', head: 'Cheque No. *', placeholder: 'Cheque no.' },
              { key: 'bank_name', head: 'Bank Name *', placeholder: 'Bank name' },
              {
                key: 'img',
                head: 'Cheque Image',
                render: (r, i) => (
                  <ImagePicker
                    compact
                    title="Upload Image"
                    hint="JPG / PNG / PDF"
                    icon="🖼"
                    value={{ b64: r.img_b64, name: r.img_name }}
                    onChange={(v) => set('cheque', f.cheque.map((c, j) => (j === i ? { ...c, img_b64: v.b64, img_name: v.name } : c)))}
                  />
                ),
              },
            ]}
          />
        </Card>
      )}

      {/* 17. References */}
      <Card num="17" title="References" note="(Both · Optional · max 3)" action={<AddButton onClick={() => addRow('ref')}>+ Add Reference</AddButton>}>
        <DynTable
          rows={f.ref}
          onChange={editRow('ref')}
          onRemove={removeRow('ref')}
          cols={[
            { key: 'name', head: 'Name * (40c)', placeholder: 'Name', maxLength: 40 },
            { key: 'address', head: 'Address * (100c)', placeholder: 'Address', maxLength: 100 },
            { key: 'relationship', head: 'Relationship * (20c)', placeholder: 'Relationship', maxLength: 20 },
          ]}
        />
      </Card>

      {/* 18. Remarks */}
      <Card num="18" title="Remarks">
        <Field label="Remarks (Optional)">
          <textarea rows={3} className={`${AREA} ${FIELD_OK}`} placeholder="Any additional remarks…" value={f.remarks} onChange={text('remarks')} />
        </Field>
      </Card>
      </fieldset>
      </ReadOnly.Provider>

      {showOfficeUse && <OfficeUseSection record={record} people={people} canEdit={isSuperAdmin} notify={notify} />}

      {showErp && (
        <Card title="ERP Code">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Field label="ERP Code" req>
              <input className={cls('erp_code')} maxLength={10} placeholder="10 alphanumeric characters" value={f.erp_code} onChange={text('erp_code')} />
            </Field>
          </div>
        </Card>
      )}

      {isEdit && (actions.approve || actions.disapprove || actions.complete) && (
        <div className="rounded-2xl border border-brand-300 bg-brand-25 px-4 py-3">
          <p className="mb-2 text-theme-sm font-semibold text-brand-600">Approval Action ({STEP_NAME[actions.type] || actions.type})</p>
          {/* 3 columns: remark takes 2, the buttons sit in the third on the right. */}
          <div className="grid grid-cols-1 items-center gap-3 md:grid-cols-3">
            <input className={`${FIELD} ${FIELD_OK} md:col-span-2`} placeholder="Remark (optional)" value={remark} onChange={(e) => setRemark(up(e.target.value))} />
            <div className="flex flex-wrap justify-end gap-2">
              {actions.approve && <Button size="sm" className="!bg-success-600 hover:!bg-success-700" onClick={() => act('approve')} isLoading={busy === 'approve'} disabled={Boolean(busy)}>✓ Approve</Button>}
              {actions.complete && <Button size="sm" onClick={() => act('complete')} isLoading={busy === 'complete'} disabled={Boolean(busy)}>✔ Complete</Button>}
              {actions.disapprove && <Button size="sm" variant="danger" onClick={() => act('disapprove')} isLoading={busy === 'disapprove'} disabled={Boolean(busy)}>✗ Reject</Button>}
              <Button size="sm" variant="secondary" onClick={onBack} disabled={Boolean(busy)}>Cancel</Button>
            </div>
          </div>
        </div>
      )}

      {!(readOnly && (actions.approve || actions.disapprove || actions.complete)) && (
      <div className="flex flex-wrap justify-end gap-2.5">
        <Button variant="secondary" onClick={onBack}>{readOnly ? '← Back' : 'Cancel'}</Button>
        {!readOnly && canDraft && <Button variant="secondary" onClick={() => save('Draft')} isLoading={busy === 'Draft'} disabled={Boolean(busy)}>Save Draft</Button>}
        {!readOnly && <Button onClick={() => save('Submitted')} isLoading={busy === 'Submitted'} disabled={Boolean(busy)}>{isEdit && record.status === 'Submitted' ? 'Save & Resubmit' : 'Submit Application'}</Button>}
      </div>
      )}
    </div>
  );
}
