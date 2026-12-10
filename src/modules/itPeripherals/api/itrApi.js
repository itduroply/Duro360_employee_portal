import { supabase } from '../../../lib/supabaseClient.js';

// IT Peripherals data, in this portal's own database. Every read and write goes through a
// database function (itr_*), which checks who may do what and runs the approval flow.

async function rpc(name, args, prefix = '') {
  const { data, error } = await supabase.rpc(name, args);
  if (error?.code === 'PGRST202' || error?.code === '42883') {
    throw new Error('IT Peripherals is not set up in the database yet. Run the migration 20261211120000_it_peripherals.sql.');
  }
  if (error) throw new Error(prefix + (error.message || 'Request failed.'));
  return data;
}

// Sends a mail the database queued (shared outbox with Customer Requisition). A failed mail never undoes the action.
async function sendQueuedMail(mailId) {
  if (!mailId) return;
  try {
    await supabase.functions.invoke('cvr-notify', { body: { mailId } });
  } catch {
    // Mail is best effort.
  }
}

async function withMail(promise) {
  const res = await promise;
  sendQueuedMail(res?.mailId);
  return res;
}

// { canUse, canRaise, isSuperAdmin, isIT, me, manager, itApproverCount, pending }
export const loadAccess = () => rpc('itr_access', {}, 'Could not check your access: ');

// Active colleagues of the same branch, for "Request For".
export const loadColleagues = async () => (await rpc('itr_colleagues', {}, 'Could not load colleagues: ')) ?? [];

// scope: 'mine' | 'pending' | 'acted' | 'all'
export const listRequisitions = async (scope) => (await rpc('itr_list', { p_scope: scope }, 'Could not load requisitions: ')) ?? [];

// The full record, with `actions` for the signed-in person. Null when not visible.
export const getRequisition = (id) => rpc('itr_get', { p_id: Number(id) }, 'Could not load the requisition: ');

export const saveRequisition = ({ id, data, status }) =>
  withMail(rpc('itr_save', { p_id: id ? Number(id) : null, p: data, p_status: status }, status === 'Draft' ? 'Save failed: ' : 'Submit failed: '));

export const decideRequisition = (id, action, remark, attachments = []) =>
  withMail(rpc('itr_decide', { p_id: Number(id), p_action: action, p_remark: remark || null, p_attachments: attachments }, 'Action failed: '));

export const issueRequisition = (id, issue) => withMail(rpc('itr_issue', { p_id: Number(id), p: issue }, 'Issue failed: '));

export const editRemark = (id, step, remark) => rpc('itr_edit_remark', { p_id: Number(id), p_step: step, p_remark: remark }, 'Save failed: ');

export const deleteRequisition = (id) => rpc('itr_delete', { p_id: Number(id) }, 'Delete failed: ');

export const activityLog = async (id) => (await rpc('itr_history', { p_id: Number(id) }, 'Could not load history: ')) ?? [];

// ── IT Heads (Super Admin) ──────────────────────────────────
export const listItHeads = async () => (await rpc('itr_routing_list', {}, 'Could not load IT Heads: ')) ?? [];
export const loadPeople = async () => (await rpc('itr_people', {}, 'Could not load employees: ')) ?? [];
export const addItHead = (userId) => rpc('itr_routing_add', { p_user: userId }, 'Could not add IT Head: ');
export const setItHeadStatus = (id, status) => rpc('itr_routing_set_status', { p_id: Number(id), p_status: status }, 'Could not update IT Head: ');
export const removeItHead = (id) => rpc('itr_routing_remove', { p_id: Number(id) }, 'Could not remove IT Head: ');
