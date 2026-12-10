import { parseJson } from '../api/cvrApi.js';
import { OFFICE_USE_STATUSES } from './constants.js';

// The print / PDF page of one application, laid out as in Cust-Ven-C.html.
// Returned as a full HTML document for the preview frame.

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pv = (v) => (v != null && String(v).trim() ? esc(v) : '<span style="color:#aaa">—</span>');
const pf = (label, value, span = 1) => `<div class="pr-field" style="grid-column:span ${span}"><div class="pr-label">${label}</div><div class="pr-value">${pv(value)}</div></div>`;
const list = (v) => (Array.isArray(parseJson(v)) ? parseJson(v) : []);
const sec = (title, body) => `<div class="pr-section"><div class="pr-sec-hd">${title}</div><div class="pr-sec-body">${body}</div></div>`;
const grid = (cells) => `<div class="pr-grid">${cells}</div>`;
const table = (heads, rows) =>
  `<table class="pr-table"><thead><tr>${heads.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows
    .map((r, i) => `<tr><td>${i + 1}</td>${r.map((c) => `<td>${pv(c)}</td>`).join('')}</tr>`)
    .join('')}</tbody></table>`;

const BADGE = {
  Draft: 'draft', New: 'new', 'Sent To HO': 'new',
  'Approved By LAO': 'approved', 'Approved By Management': 'approved', 'Certificate Issued': 'approved',
  'Disapproved By LAO': 'dis', 'Disapproved By Management': 'dis',
};

const CSS = `
body{margin:0;font-family:Arial,sans-serif;font-size:12px;color:#111;background:#fff;}
.wrap{padding:12mm 14mm;}
.pr-header{text-align:center;margin-bottom:14px;border-bottom:3px solid #1e3a8a;padding-bottom:10px;}
.pr-company{font-size:18px;font-weight:700;color:#1e3a8a;letter-spacing:1px;}
.pr-subtitle{font-size:11px;color:#333;margin-top:2px;}
.pr-appno{display:inline-block;background:#dbeafe;border:2px solid #1e40af;padding:2px 10px;border-radius:4px;font-size:11px;font-weight:700;color:#1e3a8a;font-family:monospace;}
.pr-section{margin-bottom:10px;border:2px solid #1e293b;border-radius:6px;overflow:hidden;page-break-inside:avoid;break-inside:avoid;}
.pr-sec-hd{background:#1e3a8a;padding:6px 12px;font-size:10px;font-weight:700;color:#fff;text-transform:uppercase;letter-spacing:.5px;-webkit-print-color-adjust:exact;print-color-adjust:exact;}
.pr-sec-body{padding:8px 10px;}
.pr-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px 16px;}
.pr-field{margin-bottom:4px;}
.pr-label{font-size:9px;color:#1e293b;text-transform:uppercase;letter-spacing:.4px;font-weight:700;}
.pr-value{font-size:11px;color:#0f172a;font-weight:500;border-bottom:1.5px solid #64748b;padding-bottom:2px;min-height:16px;}
.pr-table{width:100%;border-collapse:collapse;font-size:10px;margin-top:4px;}
.pr-table th{background:#334155;padding:5px 7px;text-align:left;font-size:9px;text-transform:uppercase;color:#fff;border:1px solid #1e293b;font-weight:700;-webkit-print-color-adjust:exact;print-color-adjust:exact;}
.pr-table td{padding:5px 7px;border:1px solid #334155;vertical-align:top;color:#0f172a;}
.pr-table tr:nth-child(even) td{background:#e2e8f0;-webkit-print-color-adjust:exact;print-color-adjust:exact;}
.pr-table tr{page-break-inside:avoid;break-inside:avoid;}
.pr-badge{display:inline-block;padding:2px 8px;border-radius:10px;font-size:10px;font-weight:700;border:1px solid;}
.pr-badge-draft{background:#e2e8f0;color:#1e293b;border-color:#94a3b8;}
.pr-badge-new{background:#bfdbfe;color:#1e3a8a;border-color:#1e40af;}
.pr-badge-approved{background:#bbf7d0;color:#14532d;border-color:#16a34a;}
.pr-badge-dis{background:#fecaca;color:#7f1d1d;border-color:#dc2626;}
@media print{.wrap{padding:8mm 10mm;}}
`;

export function buildPrintHtml(app, { salesPersonName = '' } = {}) {
  const props = list(app.proprietors);
  const sigs = list(app.signatories);
  const banks = list(app.bank_details);
  const brands = list(app.other_brands);
  const stocks = list(app.stockists);
  const cheqs = list(app.cheques);
  const refs = list(app.ref_details);
  const ships = list(app.shipping_addresses);
  const dateStr = app.created_at ? new Date(app.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
  const expBrands = [app.exp_brand_duro && 'Duro', app.exp_brand_tower && 'Tower', app.exp_brand_ntd && 'NTD', app.exp_brand_other && (app.exp_brand_other_name || 'Other')].filter(Boolean).join(', ');

  let html = `
  <div class="pr-header">
    <div class="pr-company">DUROPLY INDUSTRIES LIMITED</div>
    <div class="pr-subtitle">Customer / Vendor Requisition Form</div>
    <div style="margin-top:6px;display:flex;align-items:center;justify-content:center;gap:12px;flex-wrap:wrap;">
      ${app.app_number ? `<span class="pr-appno">${esc(app.app_number)}</span>` : ''}
      <span class="pr-badge pr-badge-${BADGE[app.status] || 'draft'}">${esc(app.status || 'Draft')}</span>
      <span style="font-size:11px;color:#1e293b;font-weight:700;">Date: ${dateStr}</span>
    </div>
  </div>`;

  html += sec('1. Party &amp; Basic Information', grid(
    pf('Party Type', app.party_type) + pf('Enterprise Type', app.enterprise_type) + pf('Category', app.category) +
    pf('Party / Firm Name', app.party_name, 2) + pf('Constitution', (app.constitution || '') + (app.constitution_other ? ` — ${app.constitution_other}` : '')) +
    pf('Selling Branch', app.selling_branch_id)
  ));
  if (app.dealership_area || app.dealership_state) {
    html += sec('1b. Area / District Details', grid(pf('Area / District for Dealership', app.dealership_area, 2) + pf('State', app.dealership_state)));
  }
  html += sec('2. Zone, Market &amp; Territory', grid(pf('Zone', app.zone) + pf('Market', app.market_name) + pf('Cluster', app.cluster_name) + pf('Type of City', app.type_of_city)));
  html += sec('3. Billing Address', grid(
    pf('Address Line 1', app.billing_addr1, 3) + pf('Address Line 2', app.billing_addr2, 3) + (app.billing_addr3 ? pf('Address Line 3', app.billing_addr3, 3) : '') +
    pf('City', app.billing_city) + pf('State', app.billing_state) + pf('PIN', app.billing_pin)
  ));
  html += sec('4. Contact Details', grid(pf('Contact Person', app.contact_person) + pf('Email', app.email) + pf('Mobile', app.mobile) + pf('Alt. Mobile', app.alt_mobile) + pf('WhatsApp', app.whatsapp)));
  html += sec('5. Tax &amp; Compliance', grid(pf('GST Type', app.gst_type) + pf('GST Status', app.gst_status) + pf('GST No.', app.gst_no) + pf('GST State', app.gst_state) + pf('PAN', app.pan)));
  html += sec('6. Customer Details', grid(
    pf('Terms of Payment', app.payment_terms_type === 'APD' ? 'APD' : `Credit Limit: Rs.${app.credit_limit || 0} | Days: ${app.credit_days || 0}`) +
    pf('Sales Person', salesPersonName || app.sales_person_id) +
    (app.dealer_code ? pf('Dealer Code (Sub Dealer)', app.dealer_code) : '') +
    (app.erp_code ? pf('ERP Code', app.erp_code) : '')
  ));
  if (props.length) {
    html += sec('7. Proprietor / Partner / Karta / Member / Director', table(['#', 'Full Name', 'Son of/Wife of', 'Age', 'Designation', 'DIN/PAN', 'Share%', 'Specimen Sig.'], props.map((p) => [p.name, p.son_wife_of, p.age, p.designation, p.din_pan, p.share, p.specimen_signature])));
  }
  if (sigs.length) html += sec('8. Authorized Signatories', table(['#', 'Full Name', 'Capacity/Role', 'Signature Reference'], sigs.map((r) => [r.name, r.capacity, r.signature])));
  if (ships.length) {
    html += sec('9. Shipping Addresses', ships.map((s, i) => `
      <div style="margin-bottom:8px;">
        <div style="font-size:10px;font-weight:700;color:#1e3a8a;margin-bottom:4px;">Address ${i + 1}</div>
        ${grid((s.addr1 ? pf('Address Line 1', s.addr1, 3) : '') + (s.addr2 ? pf('Address Line 2', s.addr2, 3) : '') + (s.addr3 ? pf('Address Line 3', s.addr3, 3) : '') +
          pf('City', s.city) + pf('Pincode', s.pin) + pf('State', s.state || '') + (s.gst ? pf('GST No.', s.gst) : '') + (s.email ? pf('Email', s.email) : '') + (s.mobile ? pf('Mobile', s.mobile) : ''))}
      </div>`).join(''));
  }
  if (banks.length) html += sec('10. Bank Details', table(['#', 'Bank Name', 'Account No.', 'IFSC', 'Type', 'Account Name', 'Branch Address'], banks.map((r) => [r.bank_name, r.account_no, r.ifsc, r.account_type, r.account_name, r.address])));
  if (expBrands) html += sec('12a. Expected Brands to be Dealt In', grid(pf('Expected Brands', expBrands, 3)));
  html += sec('12. Details of Existing Business', grid(
    pf('Nature of Business', app.biz_nature, 3) + pf('Since Date', app.biz_date) + pf('Year', app.biz_year) + pf('Godown Area sq.ft', app.godown_area) +
    pf('Shop', app.shop_type) + pf('Godown', app.godown_type) + pf('Residence', app.residence_type)
  ));
  if (brands.length) html += sec('13. Other Plywood Brands', table(['#', 'Brand', 'Since When', 'Monthly Sale'], brands.map((r) => [r.brand, r.since_when, r.monthly_sale])));
  if (stocks.length) html += sec('14. Other Stockists / Dealers', table(['#', 'Firm Name', 'Address', 'Brand', 'Monthly Sale'], stocks.map((r) => [r.firm_name, r.address, r.brand, r.monthly_sale])));
  html += sec('15. Additional Information', grid(
    pf('Expected Business ₹', app.expected_business) + pf('Payment Terms', app.payment_terms) + pf('Capacity to Invest Lacs', app.capacity_invest) +
    pf('Total Investment Lacs', app.total_invest) + pf('Convicted/Insolvent', app.convicted)
  ));
  if (cheqs.length) html += sec('16. Cheques Enclosed', table(['#', 'Cheque No.', 'Bank Name'], cheqs.map((r) => [r.cheque_no, r.bank_name])));
  if (refs.length) html += sec('17. References', table(['#', 'Name', 'Address', 'Relationship'], refs.map((r) => [r.name, r.address, r.relationship])));
  if (app.remarks) html += sec('18. Remarks', `<div style="font-size:11px;line-height:1.7;">${pv(app.remarks)}</div>`);
  html += sec('20. Documents &amp; Declaration', `
    <p style="font-size:11px;font-weight:700;margin:0 0 6px;">Documents to be enclosed:</p>
    <ol style="padding-left:16px;font-size:10.5px;line-height:2;margin:0 0 10px;">
      <li>Photocopy of GST Registration Certificate — Form GST REG-06 — with all annexures (A &amp; B) attested by one of the signatories.</li>
      <li>In case of Partnership Firm, copy of partnership deed duly attested by the partners along with a Letter of Authority.</li>
      <li>List of partners along with their addresses in case Dealer / Distributor is part of a firm associated with the Person.</li>
      <li>Copy of list of Directors along with their addresses in case Dealer / Distributor is a Company.</li>
      <li>Photocopy of PAN of the Firm duly attested by the Partners / Proprietor / Director.</li>
    </ol>
    <div style="padding:7px 10px;background:#fef9c3;border:2px solid #ca8a04;border-radius:4px;font-size:10px;color:#713f12;font-weight:700;margin-bottom:12px;">⚠️ All documents are mandatory. Application shall be rejected if any document is missing.</div>
    <p style="font-size:11px;line-height:1.8;margin:0 0 8px;">Kindly consider favorably my / our request to become an Authorized Dealer of <strong>Duroply Industries Limited</strong>.</p>
    <p style="font-size:11px;line-height:1.8;margin:0 0 8px;">I / We ______________________________ (Name of the Applicant) certify that the above particulars are correct and true. In case of any change, I / We ______________________________ (Name of the Applicant Firm) undertake to inform you.</p>
    <p style="font-size:11px;line-height:1.8;margin:0 0 20px;">I / We ______________________________ further confirm that I / We shall be solely responsible for collection of payment for sales made from our business place.</p>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:32px;margin-bottom:16px;">
      <div style="border-top:2px solid #1e293b;padding-top:6px;font-size:10px;">Date: ___________________</div>
      <div style="border-top:2px solid #1e293b;padding-top:6px;font-size:10px;">
        Yours faithfully<br>For THE — _______________________<br><br>_________________________________<br>
        <strong>Proprietor / Karta / Partner / Director</strong><br><em>Signature with Seal</em>
      </div>
    </div>
    <div style="border-top:2px solid #1e293b;padding-top:10px;">
      <strong style="font-size:10.5px;">Please Note:</strong>
      <ol style="padding-left:16px;font-size:10px;line-height:2;margin-top:4px;">
        <li>We encourage our Dealers / Distributors to use digital payments only.</li>
        <li>Dealership of given territory may be revoked if performance is found unsatisfactory.</li>
        <li>Goods once sold by Duroply Industries Ltd. will not be taken back.</li>
        <li>Duroply Industries Ltd. reserves the right to revise policies from time to time without prior notification.</li>
        <li>All disputes are subject to <strong>Kolkata Jurisdiction</strong> only.</li>
      </ol>
    </div>`);

  // For Office Use, on its own page.
  if (OFFICE_USE_STATUSES.includes(app.status || '')) {
    const ou = parseJson(app.office_use) || {};
    const ouBrands = [ou.brand_duro && 'Duro', ou.brand_tower && 'Tower', ou.brand_ntd && 'NTD', ou.brand_other && (ou.brand_other_name || 'Other')].filter(Boolean).join(', ') || '—';
    const total = ((parseFloat(ou.qtr1) || 0) + (parseFloat(ou.qtr2) || 0) + (parseFloat(ou.qtr3) || 0) + (parseFloat(ou.qtr4) || 0)).toFixed(2);
    html += '<div style="page-break-before:always;"></div>';
    html += `<div class="pr-header" style="margin-top:0;"><div class="pr-company" style="font-size:14px;">FOR OFFICE USE ONLY</div><div class="pr-subtitle">${pv(app.party_name)} &nbsp;|&nbsp; ${pv(app.app_number)}</div></div>`;
    html += sec('Verification &amp; Recommendation', grid(pf('Name of Dealer', app.party_name, 3) + pf('2. Details Verified by (Name &amp; Designation)', ou.verified_by, 3) + pf('3. Appointment Recommended by', ou.recommended_by, 3)));
    html += sec('4. Approved by', grid(pf('SM / BM / DBM', ou.approved_bm) + pf('RM / GM / VP', ou.approved_rm) + pf('Managing Director', ou.approved_md)));
    html += sec('5 &amp; 6. Sales Person &amp; Brands', grid(pf('5. Sales Person Mapped', ou.sales_person, 3) + pf('6. Expected Brands', ouBrands, 3)));
    html += sec('7. Expected Business (Rs. in Lacs)', grid(pf('Qtr I (Apr-Jun)', ou.qtr1) + pf('Qtr II (Jul-Sep)', ou.qtr2) + pf('Qtr III (Oct-Dec)', ou.qtr3) + pf('Qtr IV (Jan-Mar)', ou.qtr4) + pf('Total (Lacs)', total, 2)));
    html += sec('8. Credit Limit', grid(pf('Amount (Rs.)', ou.credit_limit) + pf('No. of Days', ou.credit_days)));
    html += sec('9 &amp; 10. Commitments &amp; Cheques', grid(
      pf('9. Exclusive Commitment', ou.exclusive) +
      (ou.exclusive === 'Yes' ? pf('Brand', ou.excl_brand) + pf('Terms', ou.excl_terms) + pf('Period', ou.excl_period) : '') +
      pf('10. Cheques Given', ou.cheque_given) +
      (ou.cheque_given === 'Yes' ? pf('Receipt No.', ou.cheque_receipt) + pf('Receipt Date', ou.cheque_date) : '')
    ));
    html += sec('11. Certification', `
      <div style="font-size:11px;line-height:1.8;margin-bottom:20px;">I ________________________ holding the designation of <strong>${pv(ou.certifier_desig)}</strong> certify that the above mentioned particulars are authentic and validated to the best of my knowledge.</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:32px;">
        <div style="border-top:1px solid #999;padding-top:6px;font-size:10px;">Date: ___________________</div>
        <div style="border-top:1px solid #999;padding-top:6px;font-size:10px;">Authorised Signatory with Seal</div>
      </div>`);
    if (ou.scan_b64 && ou.scan_b64.length > 10) {
      html += sec('Scanned Copy', ou.scan_b64.startsWith('data:image')
        ? `<div style="text-align:center;"><img src="${ou.scan_b64}" style="max-width:100%;max-height:500px;border:1px solid #ddd;border-radius:4px;"></div>`
        : `<div style="padding:20px;font-size:13px;color:#555;text-align:center;">&#128196; Scanned PDF attached: <strong>${pv(ou.scan_name)}</strong></div>`);
    }
  }

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(app.app_number || 'Customer Requisition')}</title><style>${CSS}</style></head><body><div class="wrap">${html}</div></body></html>`;
}
