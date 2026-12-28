import { supabase } from '../../../lib/supabaseClient.js';

// Customer Requisition data, in this portal's own database. Every read and write goes
// through a database function (cvr_*), which checks who may do what and runs the approval flow.

function fail(error, prefix = '') {
  if (error) throw new Error(prefix + (error.message || 'Request failed.'));
}

// JSON text or a JSON value -> the parsed value (null when unreadable).
export function parseJson(value) {
  if (value == null || value === '') return null;
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

async function rpc(name, args, prefix) {
  const { data, error } = await supabase.rpc(name, args);
  if (error?.code === 'PGRST202' || error?.code === '42883') {
    throw new Error('Customer/Vendor Requisition is not set up in the database yet. Run the migrations 20261210120000_customer_requisition.sql and 20261227120000_vendor_requisition.sql.');
  }
  fail(error, prefix);
  return data;
}

// Sends a mail the database queued. A failed mail never undoes the action.
async function sendQueuedMail(mailId) {
  if (!mailId) return;
  try {
    await supabase.functions.invoke('cvr-notify', { body: { mailId } });
  } catch {
    // Mail is best effort.
  }
}

// { canUse, isSuperAdmin, approvalType, me: {id, name, employeeId, designation, email}, missingApprovers }
export const loadAccess = () => rpc('cvr_access', {}, 'Could not check your access: ');

// Active employees for the Sales Person and Office Use pickers.
export async function loadPeople() {
  const rows = (await rpc('cvr_people', {}, 'Could not load employees: ')) ?? [];
  return rows.map((p) => ({
    id: p.id,
    userid: p.employee_id || '',
    name: p.name || '',
    label: `${p.name || ''}${p.employee_id ? ` (${p.employee_id})` : ''}`,
    nameWithDesig: (p.name || '') + (p.designation ? ` — ${p.designation}` : ''),
  }));
}

// partyType: 'Customer' or 'Vendor'.
export const listApplications = async (partyType = 'Customer') => (await rpc('cvr_list', { p_party_type: partyType }, 'Could not load applications: ')) ?? [];

// Records an approver of this type acts on: my_state 'Pending', 'Approved' or 'Rejected'.
export const listMyApprovals = async (partyType = 'Customer') => (await rpc('cvr_my_approvals', { p_party_type: partyType }, 'Could not load your approvals: ')) ?? [];

// The full record, with `actions`, `can_edit` and `can_delete` for the signed-in person.
export const getApplication = (id) => rpc('cvr_get', { p_id: Number(id) }, 'Could not load the record: ');

// Saves a draft or submits. Returns { id, appNumber }.
export async function saveApplication({ id, data, status }) {
  const res = await rpc('cvr_save', { p_id: id ? Number(id) : null, p: data, p_status: status }, status === 'Draft' ? 'Save failed: ' : 'Submit failed: ');
  sendQueuedMail(res?.mailId);
  return res;
}

export const deleteApplication = (id) => rpc('cvr_delete', { p_id: Number(id) }, 'Delete failed: ');

export const saveOfficeUse = (id, officeUse) => rpc('cvr_save_office_use', { p_id: Number(id), p: officeUse }, 'Save failed: ');

// Written only by the database trigger on cvr_applications.
export const activityLog = async (id) => (await rpc('cvr_history', { p_id: Number(id) }, 'Could not load history: ')) ?? [];

async function decide(id, action, { remark = null, erpCode = null } = {}, prefix) {
  const res = await rpc('cvr_decide', { p_id: Number(id), p_action: action, p_remark: remark, p_erp_code: erpCode }, prefix);
  sendQueuedMail(res?.mailId);
  return res;
}

export const approveApplication = (id) => decide(id, 'approve', {}, 'Approve failed: ');

// Sends the record back to Draft. The remark is kept only when one was typed.
export const disapproveApplication = (id, remark) => decide(id, 'disapprove', { remark: String(remark || '').trim() || null }, 'Disapprove failed: ');

// EDP completes with the ERP Code (max 10 letters or digits).
export function completeApplication(id, erpCode) {
  const code = String(erpCode || '').trim().toUpperCase();
  if (!code) throw new Error('Please enter ERP Code before marking Complete');
  if (!/^[A-Z0-9]{1,10}$/.test(code)) throw new Error('ERP Code must be max 10 alphanumeric characters');
  return decide(id, 'complete', { erpCode: code }, 'Complete failed: ');
}

// Vendor: EDP completes with the Vendor Code (max 30 characters).
export function completeVendor(id, vendorCode) {
  const code = String(vendorCode || '').trim().toUpperCase();
  if (!code) throw new Error('Vendor Code is required');
  if (code.length > 30) throw new Error('Vendor Code must be at most 30 characters');
  return decide(id, 'complete', { erpCode: code }, 'Complete failed: ');
}

// ── Approvers (Super Admin) ──────────────────────────────────
// appKey: 'customer_requisition' or 'vendor_requisition'.
export const listRouting = async (appKey = 'customer_requisition') => (await rpc('cvr_routing_list', { p_app_key: appKey }, 'Could not load approvers: ')) ?? [];
export const addRouting = (userId, role, level, appKey = 'customer_requisition') =>
  rpc('cvr_routing_add', { p_user: userId, p_role: role, p_level: Number(level), p_app_key: appKey }, 'Could not add approver: ');
export const setRoutingStatus = (id, status) => rpc('cvr_routing_set_status', { p_id: Number(id), p_status: status }, 'Could not update approver: ');
export const removeRouting = (id) => rpc('cvr_routing_remove', { p_id: Number(id) }, 'Could not remove approver: ');
