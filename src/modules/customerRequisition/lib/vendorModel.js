import { parseJson } from '../api/cvrApi.js';
import { MAX_ROWS, ROW } from './formModel.js';

// Vendor Requisition form state, as Ven-V.html collects it. Saved in cvr_applications
// with party_type 'Vendor'. Repeating tables reuse the customer row shapes (ROW).

export { MAX_ROWS, ROW };

const IMAGES = ['pan', 'gst', 'msme_cert', 'kyc_aadhar', 'kyc_other1', 'kyc_other2'];
const blankFile = () => ({ b64: '', name: '' });

export function emptyVendor() {
  return {
    party_type: 'Vendor', vendor_group: '', enterprise_type: '', category: '', party_name: '',
    credit_days: '0', vendor_code: '', associated_employee_id: '',
    billing_addr1: '', billing_addr2: '', billing_addr3: '', billing_city: '', billing_pin: '', billing_state: '',
    contact_person: '', email: '', mobile: '', alt_mobile: '', whatsapp: '',
    gst_status: '', gst_type: '', vendor_gst_category: '', gst_no: '', gst_state: '', pan: '',
    tds_type: '', tds_section: '',
    msme_registered: 'No', msme_category: '', udyam_no: '', udyam_date: '',
    biz_nature: '', biz_date: '', biz_year: '', godown_area: '', shop_type: '', godown_type: '', residence_type: '',
    remarks: '',
    prop: [], ship: [], bank: [], cheque: [],
    ...Object.fromEntries(IMAGES.map((k) => [`${k}_image`, blankFile()])),
  };
}

const str = (v) => (v == null ? '' : String(v));
const rows = (value, blank) => (Array.isArray(parseJson(value)) ? parseJson(value) : []).map((r) => ({ ...blank, ...Object.fromEntries(Object.entries(r || {}).map(([k, v]) => [k, str(v)])) }));

export function vendorFromRecord(app) {
  const base = emptyVendor();
  const f = { ...base };
  Object.keys(base).forEach((k) => {
    if (typeof base[k] === 'string' && app[k] != null) f[k] = str(app[k]);
  });
  f.party_type = 'Vendor';
  f.msme_registered = app.msme_registered || 'No';
  f.udyam_date = app.udyam_date ? String(app.udyam_date).slice(0, 10) : '';
  f.biz_date = app.biz_date ? String(app.biz_date).slice(0, 10) : '';
  IMAGES.forEach((k) => {
    f[`${k}_image`] = { b64: app[`${k}_image_b64`] || '', name: app[`${k}_image_name`] || '' };
  });
  f.prop = rows(app.proprietors, ROW.prop);
  f.ship = rows(app.shipping_addresses, ROW.ship);
  f.bank = rows(app.bank_details, ROW.bank);
  f.cheque = rows(app.cheques, ROW.cheque);
  return f;
}

const strip = (list, keys) => list.map((r) => Object.fromEntries(keys.map((k) => [k, str(r[k]).trim()])));

// Form state -> the columns cvr_save expects.
export function vendorRecord(f) {
  const t = (v) => str(v).trim();
  const msme = f.msme_registered === 'Yes';
  const out = {
    party_type: 'Vendor', vendor_group: t(f.vendor_group), enterprise_type: t(f.enterprise_type), category: t(f.category),
    party_name: t(f.party_name), credit_days: parseInt(f.credit_days, 10) || 0, credit_limit: 0,
    associated_employee_id: t(f.associated_employee_id) || null,
    billing_addr1: t(f.billing_addr1), billing_addr2: t(f.billing_addr2), billing_addr3: t(f.billing_addr3),
    billing_city: t(f.billing_city), billing_pin: t(f.billing_pin), billing_state: t(f.billing_state),
    contact_person: t(f.contact_person), email: t(f.email), mobile: t(f.mobile), alt_mobile: t(f.alt_mobile), whatsapp: t(f.whatsapp),
    gst_status: t(f.gst_status), gst_type: t(f.gst_type), vendor_gst_category: t(f.vendor_gst_category),
    gst_no: t(f.gst_no), gst_state: t(f.gst_state), pan: t(f.pan),
    tds_type: t(f.tds_type), tds_section: t(f.tds_section),
    msme_registered: f.msme_registered || 'No',
    msme_category: msme ? t(f.msme_category) : '', udyam_no: msme ? t(f.udyam_no) : '', udyam_date: msme ? t(f.udyam_date) || null : null,
    biz_nature: t(f.biz_nature), biz_date: t(f.biz_date) || null, biz_year: t(f.biz_year), godown_area: parseFloat(f.godown_area) || null,
    shop_type: f.shop_type, godown_type: f.godown_type, residence_type: f.residence_type,
    remarks: t(f.remarks),
    proprietors: strip(f.prop, Object.keys(ROW.prop)),
    shipping_addresses: strip(f.ship, Object.keys(ROW.ship)),
    bank_details: strip(f.bank, Object.keys(ROW.bank)),
    cheques: f.cheque.map((c) => ({ cheque_no: t(c.cheque_no), bank_name: t(c.bank_name), img_b64: c.img_b64 || '', img_name: c.img_name || '' })),
  };
  IMAGES.forEach((k) => {
    const file = k === 'msme_cert' && !msme ? blankFile() : f[`${k}_image`];
    out[`${k}_image_b64`] = file.b64 || '';
    out[`${k}_image_name`] = file.name || '';
  });
  return out;
}

// Ven-V.html's submit checks. Returns { errors: {field: true}, messages, ok }.
export function validateVendor(f) {
  const errors = {};
  const messages = [];
  const req = (k) => {
    if (!str(f[k]).trim()) errors[k] = true;
  };
  ['vendor_group', 'category', 'party_name', 'email', 'gst_status', 'vendor_gst_category', 'pan', 'tds_type', 'tds_section',
    'billing_addr1', 'billing_city', 'billing_pin', 'billing_state'].forEach(req);
  if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) errors.email = true;
  const pan = str(f.pan).trim();
  if (pan && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan)) {
    errors.pan = true;
    messages.push('PAN must be 5 letters, 4 digits and 1 letter (AAAAA9999A)');
  }
  if (f.gst_status === 'Registered') {
    req('gst_type');
    req('gst_state');
    const gst = str(f.gst_no).trim();
    if (!/^\d{2}[A-Z]{5}\d{4}[A-Z]\d[Z][A-Z0-9]$/.test(gst)) {
      errors.gst_no = true;
      messages.push('GST No. must be 15 characters in the right format');
    }
  }
  if (f.msme_registered === 'Yes') {
    ['msme_category', 'udyam_no', 'udyam_date'].forEach(req);
    if (!f.msme_cert_image.b64) {
      errors.msme_cert_image = true;
      messages.push('MSME Certificate is required when registered under MSME');
    }
  }
  if (Object.keys(errors).length && !messages.length) messages.push('Please fill in the highlighted fields');
  return { errors, messages, ok: !Object.keys(errors).length && !messages.length };
}

// Which section each field sits in, so the side menu can show where the errors are.
export const SECTION_FIELDS = {
  basic: ['vendor_group', 'category', 'party_name'],
  billing: ['billing_addr1', 'billing_city', 'billing_pin', 'billing_state'],
  contact: ['email'],
  tax: ['gst_status', 'gst_type', 'vendor_gst_category', 'gst_no', 'gst_state', 'pan', 'tds_type', 'tds_section'],
  msme: ['msme_category', 'udyam_no', 'udyam_date', 'msme_cert_image'],
};
