import * as XLSX from 'xlsx';
import { parseJson } from '../api/cvrApi.js';

// The MASTER sheet of one application, with the rows and labels of the HTML's
// Excel export. Cells are never merged: each label and value has its own cell
// (left block in columns A-B, right block in columns E-F).

const list = (v) => (Array.isArray(parseJson(v)) ? parseJson(v) : []);
const s = (v) => (v == null ? '' : v);

export function downloadExcel(app, { salesPersonName = '', createdBy = '' } = {}) {
  const ships = list(app.shipping_addresses);
  const banks = list(app.bank_details);
  const cheqs = list(app.cheques);
  const ou = parseJson(app.office_use) || {};
  const today = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' });

  const rows = [];
  const blank = () => rows.push([]);
  const section = (title) => rows.push([title]);
  const full = (label, value) => rows.push([label, s(value)]);
  const two = (l1, v1, l2 = '', v2 = '') => rows.push([l1, s(v1), '', '', l2, s(v2)]);

  rows.push(['DUROPLY INDUSTRIES LIMITED']);
  rows.push(['Customer / Vendor Requisition Form']);
  rows.push([s(app.app_number), '', '', '', `Date: ${today}`]);
  blank();

  section('1.  PARTY & BASIC INFORMATION');
  two('Party Type', app.party_type, 'Enterprise Type', app.enterprise_type);
  two('Category', app.category, 'Constitution', (app.constitution || '') + (app.constitution_other ? ` - ${app.constitution_other}` : ''));
  full('Party / Firm Name', app.party_name);
  two('Selling Branch', app.selling_branch_id);
  blank();

  if (app.dealership_area || app.dealership_state) {
    section('1b. AREA / DISTRICT DETAILS');
    full('Area / District for Dealership', app.dealership_area);
    two('State', app.dealership_state);
    blank();
  }

  section('2.  ZONE, MARKET & TERRITORY');
  two('Zone', app.zone, 'Market Name', app.market_name);
  two('Cluster Name', app.cluster_name, 'Type of City', app.type_of_city);
  blank();

  section('3.  BILLING ADDRESS');
  full('Address Line 1', app.billing_addr1);
  full('Address Line 2', app.billing_addr2);
  full('Address Line 3', app.billing_addr3);
  two('City', app.billing_city, 'State', app.billing_state);
  two('Pincode', app.billing_pin, 'Selling Branch', app.selling_branch_id);
  blank();

  if (ships.length) {
    section('9.  SHIPPING ADDRESS (Customer Only)');
    ships.forEach((sh, i) => {
      rows.push([`Shipping Address ${i + 1}`]);
      full('Address Line 1', sh.addr1);
      full('Address Line 2', sh.addr2);
      full('Address Line 3', sh.addr3);
      two('City', sh.city, 'Pincode', sh.pin);
      two('State', sh.state, 'GST No.', sh.gst);
      two('Email', sh.email, 'Mobile', sh.mobile);
    });
    blank();
  }

  section('4.  CONTACT DETAILS');
  two('Contact Person', app.contact_person, 'Mobile No.', app.mobile);
  two('Email ID', app.email, 'Alt. Mobile', app.alt_mobile);
  two('WhatsApp No.', app.whatsapp);
  blank();

  section('5.  TAX & COMPLIANCE');
  two('GST Type', app.gst_type, 'GST Status', app.gst_status);
  two('GST No.', app.gst_no, 'GST State', app.gst_state);
  two('PAN No.', app.pan, 'GST Category', app.vendor_gst_category);
  blank();

  section('6.  CUSTOMER / VENDOR DETAILS');
  const apd = app.payment_terms_type === 'APD';
  two('Credit Limit', apd ? '0' : s(app.credit_limit || '0'), 'Credit Days', apd ? '0' : s(app.credit_days || '0'));
  two('Sales Person', ou.sales_person || salesPersonName, 'Created By', createdBy);
  if (app.erp_code) two('ERP Code', app.erp_code);
  blank();

  if (banks.length) {
    section('10. BANK DETAILS');
    rows.push(['#', 'Bank Name', 'Account No.', 'IFSC', 'Type', 'Account Name', 'Branch Address']);
    banks.forEach((b, i) => rows.push([i + 1, s(b.bank_name), s(b.account_no), s(b.ifsc), s(b.account_type), s(b.account_name), s(b.address)]));
    blank();
  }

  if (cheqs.length) {
    section('16. CHEQUES ENCLOSED');
    rows.push(['#', 'Cheque No.', 'Name of Bank']);
    cheqs.forEach((c, i) => rows.push([i + 1, s(c.cheque_no), s(c.bank_name)]));
    blank();
  }

  [
    'Note:',
    '1) Selling Branch to be chosen from the List provided, if Party type is Customer.',
    '2) Scanned copies of GST, PAN and Service tax registration to be given along with requisition.',
    '3) Category code to be selected from the list provided with GL Code.',
    '4) While creating party code for sub dealer, provide respective dealer code also.',
    '5) Credit limit and Credit days is mandatory in case party type is Customer.',
    '6) Name of Employee who introduced this customer needed to be filled up.',
    '7) Party Code will be allotted only after online verification of applicable registrations.',
    '8) Sales Person name is with whom customer is to be mapped.',
  ].forEach((n) => rows.push([n]));

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [{ wch: 28 }, { wch: 34 }, { wch: 14 }, { wch: 12 }, { wch: 22 }, { wch: 34 }, { wch: 28 }, { wch: 12 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'MASTER');
  const filename = `${(app.party_name || 'CVR').replace(/[^a-zA-Z0-9]/g, '_').toUpperCase()}-${app.app_number || 'REQ'}.xlsx`;
  XLSX.writeFile(wb, filename);
  return filename;
}
