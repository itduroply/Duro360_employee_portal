import { useState } from 'react';
import Button from '../../components/common/Button.jsx';
import { officeUseForSave, officeUseFromRecord } from './lib/formModel.js';
import { saveOfficeUse } from './api/cvrApi.js';
import { FIELD, FIELD_OK, Check, ImagePicker, RadioRow, up } from './ui.jsx';

const MAX_SCAN_BYTES = 5 * 1024 * 1024;

function OfuField({ label, children, className = '' }) {
  return (
    <div className={className}>
      <label className="mb-1 block text-[11px] font-medium text-gray-500">{label}</label>
      {children}
    </div>
  );
}

function OfuSection({ title, children }) {
  return (
    <div className="border-b border-dashed border-gray-200 pb-4 last:border-0 last:pb-0">
      {title && <p className="mb-2.5 text-theme-xs font-semibold uppercase tracking-wide text-gray-600">{title}</p>}
      {children}
    </div>
  );
}

// "For Office Use Only". Editable by a super admin; read-only for everyone else.
export default function OfficeUseSection({ record, people, canEdit, notify }) {
  const [o, setO] = useState(() => officeUseFromRecord(record, people));
  const [saving, setSaving] = useState(false);
  const set = (k, v) => setO((s) => ({ ...s, [k]: v }));
  const box = `${FIELD} ${FIELD_OK}`;
  const txt = (k, upper = true) => ({ value: o[k], disabled: !canEdit, onChange: (e) => set(k, upper ? up(e.target.value) : e.target.value) });

  async function save() {
    setSaving(true);
    try {
      await saveOfficeUse(record.id, officeUseForSave(o));
      notify('Office use data saved successfully', 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="overflow-hidden rounded-2xl border-2 border-warning-300 bg-white">
      <div className="flex items-center justify-between border-b border-warning-200 bg-warning-50 px-5 py-3">
        <h3 className="text-theme-sm font-bold text-warning-800">📋 For Office Use Only</h3>
        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${canEdit ? 'bg-success-100 text-success-700' : 'bg-gray-100 text-gray-600'}`}>{canEdit ? 'Editable' : 'View Only'}</span>
      </div>
      <div className="flex flex-col gap-4 px-5 py-4">
        {!canEdit && <div className="rounded-lg bg-gray-50 px-3 py-2 text-theme-xs text-gray-600">🔒 Read-only. Only authorised office staff can edit this section.</div>}

        <OfuSection>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <OfuField label="1. Name of the Dealer"><input className={box} value={record.party_name || ''} disabled /></OfuField>
            <OfuField label="5. Sales Person Mapped"><input className={box} placeholder="Name of sales person" {...txt('sales_person')} /></OfuField>
          </div>
        </OfuSection>

        <OfuSection title="Verification & Recommendation">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <OfuField label="2. Details Verified by (Name & Designation)">
              <select className={box} value={o.verified_by} disabled={!canEdit} onChange={(e) => set('verified_by', e.target.value)}>
                <option value="">— Select User —</option>
                {people.map((p) => <option key={p.id} value={p.nameWithDesig}>{p.nameWithDesig}</option>)}
                {o.verified_by && !people.some((p) => p.nameWithDesig === o.verified_by) && <option>{o.verified_by}</option>}
              </select>
            </OfuField>
            <OfuField label="3. Appointment Recommended by">
              <select className={box} value={o.recommended_by} disabled={!canEdit} onChange={(e) => set('recommended_by', e.target.value)}>
                <option value="">— Select User —</option>
                {people.map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}
                {o.recommended_by && !people.some((p) => p.name === o.recommended_by) && <option>{o.recommended_by}</option>}
              </select>
            </OfuField>
          </div>
        </OfuSection>

        <OfuSection title="4. Approved by">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {[
              ['approved_bm', 'SM / BM / DBM'],
              ['approved_rm', 'RM / GM / VP'],
              ['approved_md', 'Managing Director'],
            ].map(([k, title]) => (
              <div key={k} className="rounded-xl border border-gray-200 p-3">
                <p className="mb-2 text-center text-[11px] font-semibold text-gray-600">{title}</p>
                <input className={box} placeholder="Name / Signature" {...txt(k)} />
              </div>
            ))}
          </div>
        </OfuSection>

        <OfuSection title="6. Expected Brands to be Dealt In">
          <div className="flex flex-wrap items-center gap-5">
            <Check label="Duro" checked={o.brand_duro} disabled={!canEdit} onChange={(v) => set('brand_duro', v)} />
            <Check label="Tower" checked={o.brand_tower} disabled={!canEdit} onChange={(v) => set('brand_tower', v)} />
            <Check label="NTD" checked={o.brand_ntd} disabled={!canEdit} onChange={(v) => set('brand_ntd', v)} />
            <Check label="Other" checked={o.brand_other} disabled={!canEdit} onChange={(v) => set('brand_other', v)} />
            <input className={`${box} min-w-[140px] flex-1`} placeholder="Specify other brand" {...txt('brand_other_name')} />
          </div>
        </OfuSection>

        <OfuSection title="7. Expected Business in Current Financial Year (Rs. in Lacs)">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {[
              ['qtr1', 'Qtr I (Apr-Jun)'],
              ['qtr2', 'Qtr II (Jul-Sep)'],
              ['qtr3', 'Qtr III (Oct-Dec)'],
              ['qtr4', 'Qtr IV (Jan-Mar)'],
            ].map(([k, label]) => (
              <OfuField key={k} label={label}>
                <input type="number" min="0" step="0.01" className={box} placeholder="0.00" {...txt(k, false)} />
              </OfuField>
            ))}
          </div>
        </OfuSection>

        <OfuSection>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <OfuField label="8. Credit Limit (Rs.)"><input type="number" min="0" className={box} placeholder="Amount in Rs." {...txt('credit_limit', false)} /></OfuField>
            <OfuField label="8. Credit Limit (Days)"><input type="number" min="0" className={box} placeholder="Days" {...txt('credit_days', false)} /></OfuField>
          </div>
        </OfuSection>

        <OfuSection title="9. Any Exclusive Commitment Given">
          <RadioRow name="ofu_exclusive" value={o.exclusive} options={['Yes', 'No']} disabled={!canEdit} onChange={(v) => set('exclusive', v)} />
          {o.exclusive === 'Yes' && (
            <div className="mt-2 grid grid-cols-1 gap-4 md:grid-cols-3">
              <OfuField label="Brand"><input className={box} placeholder="Brand name" {...txt('excl_brand')} /></OfuField>
              <OfuField label="Terms & Conditions"><input className={box} placeholder="Terms" {...txt('excl_terms')} /></OfuField>
              <OfuField label="Time Period"><input className={box} placeholder="e.g. 1 year" {...txt('excl_period')} /></OfuField>
            </div>
          )}
        </OfuSection>

        <OfuSection title="10. Cheques Given">
          <RadioRow name="ofu_cheque" value={o.cheque_given} options={['Yes', 'No']} disabled={!canEdit} onChange={(v) => set('cheque_given', v)} />
          {o.cheque_given === 'Yes' && (
            <div className="mt-2 grid grid-cols-1 gap-4 md:grid-cols-2">
              <OfuField label="Receipt No."><input className={box} placeholder="Receipt number" {...txt('cheque_receipt')} /></OfuField>
              <OfuField label="Receipt Date"><input type="date" className={box} {...txt('cheque_date', false)} /></OfuField>
            </div>
          )}
        </OfuSection>

        <OfuSection>
          <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 text-theme-xs leading-8 text-gray-600">
            I <span className="inline-block min-w-[120px] border-b border-gray-400">&nbsp;</span> holding the designation of{' '}
            <input
              className="inline-block w-44 border-0 border-b border-gray-300 bg-transparent px-1.5 py-0.5 text-theme-xs text-gray-800 focus:border-brand-400 focus:outline-none"
              placeholder="Designation"
              {...txt('certifier_desig')}
            />{' '}
            certify that the above mentioned particulars are authentic and validated to the best of my knowledge.
          </div>
        </OfuSection>

        <OfuSection title="📷 Upload Signed / Scanned Copy">
          <div className="max-w-md">
            <ImagePicker
              title="Click to upload scanned copy"
              hint="JPG, PNG or PDF · Max 5 MB"
              value={{ b64: o.scan_b64, name: o.scan_name }}
              disabled={!canEdit}
              maxBytes={MAX_SCAN_BYTES}
              onReject={(m) => notify(m, 'error')}
              onChange={(v) => setO((s) => ({ ...s, scan_b64: v.b64, scan_name: v.name }))}
            />
          </div>
        </OfuSection>

        {canEdit && (
          <div className="text-right">
            <Button size="sm" onClick={save} isLoading={saving}>💾 Save Office Use Data</Button>
          </div>
        )}
      </div>
    </section>
  );
}
