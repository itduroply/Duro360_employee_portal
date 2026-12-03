import { supabase } from '../lib/supabaseClient';

// Visiting Card requisitions. Every call goes through a database function
// (supabase/migrations/20261201140000_visiting_card_requisitions.sql); the
// tables cannot be read from the browser directly.

function fail(error) {
  if (error) throw new Error(error.message);
}

export const VC_STATUS_LABEL = {
  PENDING_MANAGER: 'Pending with Manager',
  PENDING_ADMIN: 'Pending with Admin',
  COMPLETED: 'Completed',
  REJECTED: 'Rejected',
};

// The database returns snake_case rows; the pages use camelCase.
export function mapRequisition(row) {
  return {
    id: row.id,
    reqNo: row.req_no,
    requesterId: row.requester_id,
    employeeId: row.requester_employee_id,
    name: row.name,
    location: row.location,
    branch: row.branch,
    designation: row.designation,
    mobile: row.mobile,
    email: row.email,
    date: row.requisition_date,
    status: row.status,
    managerName: row.manager_name,
    managerDecision: row.manager_decision,
    managerRemarks: row.manager_remarks,
    managerDecidedAt: row.manager_decided_at,
    adminName: row.admin_name,
    adminDecision: row.admin_decision,
    adminRemarks: row.admin_remarks,
    adminDecidedAt: row.admin_decided_at,
    documentNumber: row.document_number,
    createdAt: row.created_at,
  };
}

async function list(rpc, args) {
  const { data, error } = await supabase.rpc(rpc, args);
  fail(error);
  return (data ?? []).map(mapRequisition);
}

export const visitingCardApi = {
  // { isAdmin, isSuperAdmin, managerPending, hasManagerHistory, adminPending }
  async access() {
    const { data, error } = await supabase.rpc('vc_access');
    fail(error);
    return data;
  },
  // Starting values for the form: name, email, mobile, designation, branch, manager.
  async profile() {
    const { data, error } = await supabase.rpc('vc_profile');
    fail(error);
    return data;
  },
  // Returns the requisition number.
  async submit({ name, location, branch, designation, mobile, email }) {
    const { data, error } = await supabase.rpc('vc_submit', { p: { name, location, branch, designation, mobile, email } });
    fail(error);
    return data;
  },
  mine: () => list('vc_my_requisitions'),
  managerInbox: () => list('vc_manager_inbox'),
  managerHistory: () => list('vc_manager_history'),
  adminList: (all = false) => list('vc_admin_list', { p_all: all }),

  async decideManager(id, approve, remarks) {
    const { error } = await supabase.rpc('vc_decide_manager', { p_id: id, p_approve: approve, p_remarks: remarks || null });
    fail(error);
  },
  // Dispatching (complete = true) needs the document number.
  async decideAdmin(id, complete, remarks, documentNumber) {
    const { error } = await supabase.rpc('vc_decide_admin', { p_id: id, p_complete: complete, p_remarks: remarks || null, p_document_number: documentNumber || null });
    fail(error);
  },

  // Super Admin: who the Visiting Card admins are (set from Users > Employees).
  async adminIds() {
    const { data, error } = await supabase.rpc('vc_admin_ids');
    fail(error);
    return data ?? [];
  },
  async setAdmin(profileId, isAdmin) {
    const { error } = await supabase.rpc('vc_set_admin', { p_profile_id: profileId, p_admin: isAdmin });
    fail(error);
  },
};
