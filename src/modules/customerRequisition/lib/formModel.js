import { parseJson } from '../api/cvrApi.js';

// Blank rows of the repeating tables, with the keys the HTML stores.
export const ROW = {
  prop: { name: '', son_wife_of: '', age: '', designation: '', din_pan: '', share: '', specimen_signature: '' },
  sig: { name: '', capacity: '', signature: '' },
  ship: { addr1: '', addr2: '', addr3: '', city: '', pin: '', state: '', gst: '', email: '', mobile: '' },
  bank: { bank_name: '', account_no: '', ifsc: '', account_type: '', account_name: '', address: '' },
  brand: { brand: '', since_when: '', monthly_sale: '' },
  stock: { firm_name: '', address: '', brand: '', monthly_sale: '' },
  cheque: { cheque_no: '', bank_name: '', img_b64: '', img_name: '' },
  ref: { name: '', address: '', relationship: '' },
};

// The most rows each table takes (none = no limit).
export const MAX_ROWS = { sig: 5, ship: 5, cheque: 2, ref: 3 };

export const EMPTY_OFFICE_USE = {
  sales_person: '', verified_by: '', recommended_by: '', approved_bm: '', approved_rm: '', approved_md: '',
  brand_duro: false, brand_tower: false, brand_ntd: false, brand_other: false, brand_other_name: '',
  qtr1: '', qtr2: '', qtr3: '', qtr4: '', credit_limit: '', credit_days: '',
  exclusive: 'No', excl_brand: '', excl_terms: '', excl_period: '',
  cheque_given: 'No', cheque_receipt: '', cheque_date: '', certifier_desig: '', scan_b64: '', scan_name: '',
};

export function emptyForm(currentUserId) {
  return {
    party_type: 'Customer', enterprise_type: '', category: '', party_name: '', constitution: '', constitution_other: '', selling_branch_id: '',
    dealership_area: '', dealership_state: '',
    zone: '', market_name: '', cluster_name: '', type_of_city: '',
    billing_addr1: '', billing_addr2: '', billing_addr3: '', billing_city: '', billing_pin: '', billing_state: '',
    contact_person: '', email: '', mobile: '', alt_mobile: '', whatsapp: '',
    gst_type: '', gst_status: '', gst_no: '', gst_state: '', pan: '',
    pan_image: { b64: '', name: '' }, gst_image: { b64: '', name: '' },
    dealer_code: '', payment_terms_type: '', credit_limit: '0', credit_days: '0', sales_person_id: currentUserId ? String(currentUserId) : '',
    prop: [], sig: [], ship: [], bank: [],
    biz_nature: '', biz_date: '', biz_year: '', godown_area: '', shop_type: '', godown_type: '', residence_type: '',
    exp_brand_duro: false, exp_brand_tower: false, exp_brand_ntd: false, exp_brand_other: false, exp_brand_other_name: '',
    brand: [], stock: [],
    expected_business: '', capacity_invest: '', total_invest: '', convicted: 'No',
    cheque: [], ref: [],
    remarks: '', erp_code: '',
  };
}

const str = (v) => (v == null ? '' : String(v));
const rows = (value, blank) => (Array.isArray(parseJson(value)) ? parseJson(value) : []).map((r) => ({ ...blank, ...Object.fromEntries(Object.entries(r || {}).map(([k, v]) => [k, str(v)])) }));

// A saved record -> form state.
export function formFromRecord(app) {
  const base = emptyForm(null);
  const f = { ...base };
  Object.keys(base).forEach((k) => {
    if (typeof base[k] === 'string' && app[k] != null) f[k] = str(app[k]);
    if (typeof base[k] === 'boolean') f[k] = Boolean(app[k]);
  });
  f.party_type = app.party_type || 'Customer';
  f.payment_terms_type = app.payment_terms_type || '';
  f.convicted = app.convicted || 'No';
  f.pan_image = { b64: app.pan_image_b64 || '', name: app.pan_image_name || '' };
  f.gst_image = { b64: app.gst_image_b64 || '', name: app.gst_image_name || '' };
  f.prop = rows(app.proprietors, ROW.prop);
  f.sig = rows(app.signatories, ROW.sig);
  f.ship = rows(app.shipping_addresses, ROW.ship);
  f.bank = rows(app.bank_details, ROW.bank);
  f.brand = rows(app.other_brands, ROW.brand);
  f.stock = rows(app.stockists, ROW.stock);
  f.cheque = rows(app.cheques, ROW.cheque);
  f.ref = rows(app.ref_details, ROW.ref);
  return f;
}

// "APD", or "Credit Limit: Rs.X | Credit Days: Y" when either is above zero.
export function paymentTermsText(f) {
  if (f.payment_terms_type === 'APD') return 'APD';
  if (parseFloat(f.credit_limit) > 0 || parseInt(f.credit_days, 10) > 0) return `Credit Limit: Rs.${f.credit_limit || 0} | Credit Days: ${f.credit_days || 0}`;
  return '';
}

const num = (v) => parseFloat(v) || 0;
const int = (v) => parseInt(v, 10) || 0;
const intOrNull = (v) => parseInt(v, 10) || null;
const strip = (list, keys) => list.map((r) => Object.fromEntries(keys.map((k) => [k, str(r[k]).trim()])));

// Form state -> the columns of cvr_applications, as the database function expects.
export function recordFromForm(f) {
  const t = (v) => str(v).trim();
  return {
    party_type: t(f.party_type), enterprise_type: t(f.enterprise_type), category: t(f.category), party_name: t(f.party_name),
    constitution: t(f.constitution), constitution_other: t(f.constitution_other), selling_branch_id: t(f.selling_branch_id) || null,
    dealership_area: t(f.dealership_area), dealership_state: t(f.dealership_state),
    exp_brand_duro: Boolean(f.exp_brand_duro), exp_brand_tower: Boolean(f.exp_brand_tower), exp_brand_ntd: Boolean(f.exp_brand_ntd),
    exp_brand_other: Boolean(f.exp_brand_other), exp_brand_other_name: t(f.exp_brand_other_name),
    zone: t(f.zone), market_name: t(f.market_name), cluster_name: t(f.cluster_name), type_of_city: t(f.type_of_city),
    billing_addr1: t(f.billing_addr1), billing_addr2: t(f.billing_addr2), billing_addr3: t(f.billing_addr3),
    billing_city: t(f.billing_city), billing_state: t(f.billing_state), billing_pin: t(f.billing_pin),
    contact_person: t(f.contact_person), email: t(f.email), mobile: t(f.mobile), alt_mobile: t(f.alt_mobile), whatsapp: t(f.whatsapp),
    gst_type: t(f.gst_type), gst_status: t(f.gst_status), gst_no: t(f.gst_no), gst_state: t(f.gst_state), pan: t(f.pan),
    dealer_code: t(f.dealer_code), payment_terms_type: t(f.payment_terms_type), erp_code: t(f.erp_code) || null,
    credit_limit: num(f.credit_limit), credit_days: int(f.credit_days), sales_person_id: t(f.sales_person_id) || null,
    biz_nature: t(f.biz_nature), biz_date: t(f.biz_date) || null, biz_year: t(f.biz_year), godown_area: parseFloat(f.godown_area) || null,
    shop_type: f.shop_type, godown_type: f.godown_type, residence_type: f.residence_type,
    expected_business: intOrNull(f.expected_business), payment_terms: paymentTermsText(f),
    capacity_invest: intOrNull(f.capacity_invest), total_invest: intOrNull(f.total_invest),
    convicted: f.convicted, remarks: t(f.remarks),
    proprietors: strip(f.prop, Object.keys(ROW.prop)),
    signatories: strip(f.sig, Object.keys(ROW.sig)),
    shipping_addresses: strip(f.ship, Object.keys(ROW.ship)),
    bank_details: strip(f.bank, Object.keys(ROW.bank)),
    other_brands: strip(f.brand, Object.keys(ROW.brand)),
    stockists: strip(f.stock, Object.keys(ROW.stock)),
    cheques: f.cheque.map((c) => ({ cheque_no: t(c.cheque_no), bank_name: t(c.bank_name), img_b64: c.img_b64 || '', img_name: c.img_name || '' })),
    ref_details: strip(f.ref, Object.keys(ROW.ref)),
    pan_image_b64: f.pan_image.b64 || '', pan_image_name: f.pan_image.name || '',
    gst_image_b64: f.gst_image.b64 || '', gst_image_name: f.gst_image.name || '',
  };
}

// The HTML's submit checks. Returns { errors: {field: true}, messages: [...] }.
export function validate(f) {
  const errors = {};
  const messages = [];
  const req = (k) => {
    if (!str(f[k]).trim()) errors[k] = true;
  };
  ['party_type', 'category', 'party_name', 'constitution', 'email', 'gst_type', 'gst_status', 'pan', 'gst_state'].forEach(req);
  if (f.party_type === 'Customer') {
    ['billing_addr1', 'billing_city', 'billing_pin', 'billing_state', 'contact_person', 'mobile', 'sales_person_id', 'zone', 'market_name', 'cluster_name'].forEach(req);
    if (!f.prop.length) messages.push('At least one Proprietor/Partner row required');
  }
  const pan = str(f.pan).trim();
  if (pan && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan)) {
    errors.pan = true;
    messages.push('Invalid PAN format (AAAAA9999A)');
  }
  if (f.gst_status === 'Registered') {
    const gst = str(f.gst_no).trim();
    if (!gst || !/^\d{2}[A-Z]{5}\d{4}[A-Z]\d[Z][A-Z0-9]$/.test(gst)) {
      errors.gst_no = true;
      messages.push('Invalid GST number format');
    }
  }
  if (Object.keys(errors).length || messages.length) messages.push('Please fix highlighted fields');
  return { errors, messages, ok: !Object.keys(errors).length && !messages.length };
}

// Saved office_use (JSON text or object) -> its form state.
export function officeUseFromRecord(app, people) {
  const d = { ...EMPTY_OFFICE_USE, ...(parseJson(app.office_use) || {}) };
  if (!d.sales_person && app.sales_person_id) {
    const p = people.find((x) => String(x.id) === String(app.sales_person_id));
    if (p) d.sales_person = p.name;
  }
  // Point 6 always follows Block 12a, and point 8 always follows Block 6.
  d.brand_duro = Boolean(app.exp_brand_duro);
  d.brand_tower = Boolean(app.exp_brand_tower);
  d.brand_ntd = Boolean(app.exp_brand_ntd);
  d.brand_other = Boolean(app.exp_brand_other);
  d.brand_other_name = app.exp_brand_other_name || '';
  d.credit_limit = app.credit_limit || '';
  d.credit_days = app.credit_days || '';
  // Text boxes hold strings; a saved 0 shows as an empty box, as in the HTML.
  Object.keys(EMPTY_OFFICE_USE).forEach((k) => {
    if (typeof EMPTY_OFFICE_USE[k] === 'string') d[k] = d[k] == null || d[k] === 0 ? '' : String(d[k]);
  });
  return d;
}

export function officeUseForSave(o) {
  return {
    ...o,
    qtr1: parseFloat(o.qtr1) || 0, qtr2: parseFloat(o.qtr2) || 0, qtr3: parseFloat(o.qtr3) || 0, qtr4: parseFloat(o.qtr4) || 0,
    credit_limit: parseFloat(o.credit_limit) || 0, credit_days: parseInt(o.credit_days, 10) || 0,
  };
}
