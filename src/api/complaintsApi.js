import { supabase } from '../lib/supabaseClient';

// Complaints filed by the Duro team. Reads go straight to the table (Row Level
// Security lets only a Super Admin, or an Admin granted `complaints`, in).
// Lookups and the save go through the database functions in
// supabase/migrations/20261028120000_add_complaints.sql.
const BUCKET = 'complaint-docs';
// The End-Customer guarantee certificate is stored in extra_paths, with this file-name prefix.
export const CERT_PREFIX = 'guarantee-certificate';
export const isCertificatePath = (path) => String(path || '').split('/').pop().startsWith(CERT_PREFIX);
// The termite certificate (End-Customer, borer / termite complaints) is kept in extra_paths too.
export const TERMITE_PREFIX = 'termite-certificate';
export const isTermitePath = (path) => String(path || '').split('/').pop().startsWith(TERMITE_PREFIX);
// The optional video of the site, kept in extra_paths too.
export const VIDEO_PREFIX = 'complaint-video';
export const isVideoPath = (path) => String(path || '').split('/').pop().startsWith(VIDEO_PREFIX);
const COLUMNS =
  'id, complaint_no, origin, dealer_code, dealer_name, branch_name, customer_name, customer_mobile, ' +
  'invoice_no, invoice_date, lines, amount, status, filed_by, filed_by_name, created_at, selling_branch, ' +
  'remarks, invoice_path, photo_paths, extra_paths, ' +
  'current_approver_id, current_approver_name, manager_level, requested_level, rejection_reason, approved_at';
// Added by migrations 20261124120000_complaint_register_details.sql and 20261124130000_complaint_edit.sql.
const DETAIL_COLUMNS = ', lead_number, coordinator_remarks, complaint_date, dealer_mobile, dealer_email, physical_visit, physical_visit_date, manufacturing_factory, version, edited_at, edited_by_name, branch_remarks, factory_response, target_close_date, actual_close_date, cn_number, cn_date, cn_value, cn_path, factory_file_path, closed_at';

// A complaint value above this goes to the factory team after the reporting
// manager and before the level approver. Same figure as complaint_factory_threshold() in the database.
export const FACTORY_ABOVE = 50000;

// Level 1 rejection criteria. Ticking any one rejects and closes the complaint.
// The codes are checked again in complaint_decide().
export const REJECTION_CRITERIA = [
  { code: 'ONE_SIDE_LAMINATION', label: 'One-side lamination/veneer pasting' },
  { code: 'OTHER_COMPANY_MATERIAL', label: 'Use of other company material' },
  { code: 'DEALER_GODOWN_DAMAGE', label: 'Dealer godown handling damage' },
  { code: 'MINOR_THICKNESS_VARIATION', label: 'Minor thickness variation' },
  { code: 'MINOR_PINHOLES', label: 'Minor pinholes' },
  { code: 'MINOR_CORE_GAPS', label: 'Minor core gaps' },
];

// Every status a complaint can hold. The PENDING ones and CLOSED are the approval flow
// (migrations 20261127120000 and 20261128120000); APPROVED and the rest are older statuses still on file.
export const COMPLAINT_STATUSES = ['PENDING_COORDINATOR', 'PENDING_MANAGER', 'PENDING_LEVEL', 'PENDING_FACTORY', 'PENDING_ACCOUNTS', 'CLOSED', 'APPROVED', 'REJECTED', 'REGISTERED', 'IN_REVIEW', 'RESOLVED'];
export const COMPLAINT_STATUS_LABEL = {
  PENDING_COORDINATOR: 'Pending with Coordinator',
  PENDING_MANAGER: 'Pending with Manager',
  PENDING_LEVEL: 'Pending with Level Approver',
  PENDING_FACTORY: 'Pending with Factory',
  PENDING_ACCOUNTS: 'Pending with Accounts',
  CLOSED: 'Closed',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  REGISTERED: 'Registered',
  IN_REVIEW: 'In Review',
  RESOLVED: 'Resolved',
};

// Decisions, mails and settings go through the complaint-approvals Edge
// Function; the rules themselves are in the database.
async function invokeApprovals(action, payload = {}) {
  const send = () => supabase.functions.invoke('complaint-approvals', { body: { action, payload } });
  let { data, error } = await send();
  // A 401 usually means the token ran out while the tab was in the background.
  // Refresh and retry once; if it still fails, the login is over.
  if (error?.context?.status === 401) {
    const { data: refreshed, error: refreshError } = await supabase.auth.refreshSession();
    if (!refreshError && refreshed?.session) ({ data, error } = await send());
    if (error?.context?.status === 401) {
      await supabase.auth.signOut();
      throw new Error('Your session has expired. Please log in again.');
    }
  }
  if (error) {
    let message = error.message;
    try {
      const body = await error.context.json();
      if (body?.error || body?.message) message = body.error || body.message;
    } catch {
      // Not JSON; keep the generic message.
    }
    throw new Error(message);
  }
  if (data?.error) throw new Error(data.error);
  return data;
}

function fail(error) {
  if (error) throw new Error(error.message);
}

// The signed-in person's id, for the history list that shows only their own complaints.
async function currentUserId() {
  const { data } = await supabase.auth.getSession();
  const id = data?.session?.user?.id;
  if (!id) throw new Error('Your session has expired. Please log in again.');
  return id;
}

function extension(file) {
  const ext = file.name.split('.').pop()?.toLowerCase();
  return ext && ext.length <= 5 ? ext : 'bin';
}

export const complaintsApi = {
  // One page of history, newest first, plus the total for the pager.
  // `statuses` keeps only those statuses; `search` matches the complaint
  // number, dealer name, dealer code or invoice number.
  // `all` (the Super Admin) lists every complaint, not only the ones this person filed.
  async list({ page, pageSize, statuses, search, all = false }) {
    const from = (page - 1) * pageSize;
    // Complaint History shows only the complaints this person filed, unless `all` is set.
    const me = all ? null : await currentUserId();
    // Commas and brackets would break the filter text, so they are dropped.
    const term = String(search ?? '').replace(/[,()*%\\]/g, ' ').trim();
    const run = (columns) => {
      let query = supabase
        .from('complaints')
        .select(columns, { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(from, from + pageSize - 1);
      if (me) query = query.eq('filed_by', me);
      if (statuses?.length) query = query.in('status', statuses);
      if (term) {
        query = query.or(
          ['complaint_no', 'dealer_name', 'dealer_code', 'invoice_no'].map((column) => `${column}.ilike.*${term}*`).join(',')
        );
      }
      return query;
    };
    let { data, error, count } = await run(COLUMNS + DETAIL_COLUMNS);
    // The database may not have the new columns yet; read the old set then.
    if (error && /column|does not exist/i.test(error.message)) ({ data, error, count } = await run(COLUMNS));
    fail(error);
    return { rows: data, total: count ?? 0 };
  },

  // Status counts for the page header strip.
  // `all` counts every complaint (the Super Admin); otherwise only this person's.
  async counts({ all = false } = {}) {
    const statuses = COMPLAINT_STATUSES;
    const me = all ? null : await currentUserId();
    const results = await Promise.all(
      statuses.map((s) => {
        const query = supabase.from('complaints').select('id', { count: 'exact', head: true }).eq('status', s);
        return me ? query.eq('filed_by', me) : query;
      })
    );
    results.forEach((r) => fail(r.error));
    return Object.fromEntries(statuses.map((s, i) => [s, results[i].count ?? 0]));
  },

  // Selling branches this person may file for (all, or just their own).
  async branches() {
    const { data, error } = await supabase.rpc('complaint_branches');
    fail(error);
    return data;
  },

  // Leads from the IT project's lead_details_reports, read live by the database
  // (migration 20261210120000_complaint_lead_lookup.sql). exact = true returns the one saved lead.
  async searchLeads(query, exact = false) {
    const { data, error } = await supabase.rpc('complaint_search_leads', { p_query: query ?? '', p_exact: exact });
    fail(error);
    return data ?? [];
  },

  // Dealers with sales in one selling branch. The branch must be one of the
  // branches tagged to this person (migration 20261113120000_complaint_multi_branch.sql).
  async dealers(branch) {
    const { data, error } = await supabase.rpc('complaint_dealers', { p_branch: branch });
    fail(error);
    return data;
  },

  // Branch assignments for the Assign Users page (Super Admin): a Map of
  // person id -> [selling branch ids]. A person with no entry files for every branch.
  async branchAssignments() {
    const { data, error } = await supabase.from('complaint_branch_access').select('profile_id, selling_branch_id');
    fail(error);
    const map = new Map();
    (data ?? []).forEach((r) => map.set(r.profile_id, [...(map.get(r.profile_id) ?? []), r.selling_branch_id]));
    return map;
  },

  // Saves the whole set in one step. An empty list means every branch.
  async setBranches(profileId, branchIds) {
    const { error } = await supabase.rpc('complaint_set_branches', { p_profile: profileId, p_branch_ids: branchIds });
    fail(error);
  },

  async invoices(dealerCode) {
    const { data, error } = await supabase.rpc('complaint_invoices', { p_dealer_code: dealerCode });
    fail(error);
    return data;
  },

  async invoiceLines(dealerCode, documentNumber) {
    const { data, error } = await supabase.rpc('complaint_invoice_lines', {
      p_dealer_code: dealerCode,
      p_document_number: documentNumber,
    });
    fail(error);
    return data;
  },

  // Uploads every file to <new id>/, then registers the complaint. A new id is
  // made on every attempt, so a retry never collides with files left by a
  // failed one. Returns the complaint number.
  async file({ invoiceFile, photoFiles, extraFiles, certificateFile, termiteFiles, videoFile, branchRemarks, factoryResponse, termiteChecks, ...complaint }) {
    const id = crypto.randomUUID();
    const invoicePath = `${id}/invoice.${extension(invoiceFile)}`;
    const photoPaths = photoFiles.map((f, i) => `${id}/photo-${i + 1}.${extension(f)}`);
    const docPaths = extraFiles.map((f, i) => `${id}/document-${i + 1}.${extension(f)}`);
    // The guarantee certificate (End-Customer) is kept first in extra_paths.
    const certPath = certificateFile ? `${id}/${CERT_PREFIX}.${extension(certificateFile)}` : null;
    // More than one termite certificate is allowed.
    const termitePaths = (termiteFiles ?? []).map((f, i) => `${id}/${TERMITE_PREFIX}-${i + 1}.${extension(f)}`);
    // Optional site video. One file at most.
    const videoPath = videoFile ? `${id}/${VIDEO_PREFIX}.${extension(videoFile)}` : null;
    const extraPaths = [...(certPath ? [certPath] : []), ...termitePaths, ...(videoPath ? [videoPath] : []), ...docPaths];
    const uploads = [
      [invoicePath, invoiceFile],
      ...photoPaths.map((p, i) => [p, photoFiles[i]]),
      ...(certPath ? [[certPath, certificateFile]] : []),
      ...termitePaths.map((p, i) => [p, termiteFiles[i]]),
      ...(videoPath ? [[videoPath, videoFile]] : []),
      ...docPaths.map((p, i) => [p, extraFiles[i]]),
    ];

    for (const [path, file] of uploads) {
      const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false });
      fail(error);
    }

    const { data, error } = await supabase.rpc('file_complaint', {
      complaint: { ...complaint, id, invoice_path: invoicePath, photo_paths: photoPaths, extra_paths: extraPaths },
    });
    fail(error);
    // Branch remarks are saved right after filing. The complaint is already
    // registered, so a failure here is reported but does not undo it.
    let branchRemarksError = '';
    if (String(branchRemarks ?? '').trim()) {
      try {
        await this.setBranchRemarks(id, branchRemarks, false);
      } catch (err) {
        branchRemarksError = err.message || 'Branch remarks could not be saved.';
      }
    }
    if (factoryResponse) {
      try {
        await this.setFactoryResponse(id, factoryResponse, false);
      } catch (err) {
        branchRemarksError ||= err.message || 'Factory response could not be saved.';
      }
    }
    // Termite answers, only when Termite is a nature of complaint. Like the branch remarks, a
    // failure here is reported but does not undo the filed complaint.
    let termiteChecksError = '';
    if (termiteChecks) {
      try {
        await this.setTermiteChecks(id, termiteChecks, false);
      } catch (err) {
        termiteChecksError = err.message || 'Termite answers could not be saved.';
      }
    }
    return { complaintNo: data, id, branchRemarksError, termiteChecksError };
  },

  // ── Approvals ───────────────────────────────────────────────
  // What the signed-in person may do: { canFile, isAccounts, isCoordinator, pending, hasHistory }.
  async access() {
    const { data, error } = await supabase.rpc('my_complaint_access');
    fail(error);
    return data;
  },
  // Complaints waiting on the signed-in person.
  async approvalInbox() {
    const { data, error } = await supabase.rpc('my_complaint_approvals');
    fail(error);
    return data ?? [];
  },
  // Every decision the signed-in person made.
  async approvalHistory() {
    const { data, error } = await supabase.rpc('my_complaint_history');
    fail(error);
    return data ?? [];
  },
  // The decisions taken on one complaint so far, oldest first.
  async decisions(complaintId) {
    const { data, error } = await supabase
      .from('complaint_approval')
      .select('id, stage, manager_level, approver_name, decision, reason, decided_at')
      .eq('complaint_id', complaintId)
      .order('decided_at');
    fail(error);
    return data ?? [];
  },
  // Short-lived download links for a complaint's invoice, photos and documents.
  async fileLinks(complaint) {
    const paths = [
      ...(complaint.invoice_path ? [[complaint.invoice_path, 'Invoice']] : []),
      ...(complaint.photo_paths ?? []).map((p, i) => [p, `Photo ${i + 1}`]),
      ...(complaint.extra_paths ?? []).map((p, i) => [p, isCertificatePath(p) ? 'Guarantee Certificate' : isTermitePath(p) ? 'Termite Certificate' : isVideoPath(p) ? 'Site Video' : `Document ${i + 1}`]),
      ...(complaint.factory_file_path ? [[complaint.factory_file_path, 'Factory attachment']] : []),
      ...(complaint.cn_path ? [[complaint.cn_path, 'CN copy']] : []),
    ];
    if (paths.length === 0) return [];
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(paths.map(([p]) => p), 600);
    fail(error);
    return paths.map(([path, label], i) => ({ path, label, url: data?.[i]?.signedUrl ?? null }));
  },
  // Tells the manager (or the accounts team) a complaint just filed is waiting on them.
  notifyFiled: (complaintNo) => invokeApprovals('notify_filed', { complaintNo }),
  // decision is APPROVED or REJECTED. A reason is mandatory to reject.
  // `version` is the version the approver saw; a complaint edited since is refused.
  // `amount` is the complaint value as the approver left it (the compensation); a changed
  // value is saved and logged. `cnPath` (from uploadCn) is needed to approve at the accounts step.
  decide: ({ complaintId, decision, reason, version, amount, cnPath, cnNumber, cnDate, cnValue, factoryFilePath, criteria }) =>
    invokeApprovals('decide', { complaintId, decision, reason, version, amount, cnPath, cnNumber, cnDate, cnValue, factoryFilePath, criteria }),
  // The factory team's attachment, stored in the complaint's folder. Returns the stored path.
  async uploadFactoryFile(complaintId, file) {
    const path = `${complaintId}/factory-${Date.now()}.${extension(file)}`;
    const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false });
    fail(error);
    return path;
  },
  // The accounts team's CN copy, stored in the complaint's folder. Returns the stored path.
  async uploadCn(complaintId, file) {
    const path = `${complaintId}/cn-${Date.now()}.${extension(file)}`;
    const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false });
    fail(error);
    return path;
  },
  // Closed complaints this person may read: the accounts team and the Coordinators see all of them.
  async closed({ page = 1, pageSize = 10, search = '' } = {}) {
    const from = (page - 1) * pageSize;
    const term = String(search ?? '').replace(/[,()*%\\]/g, ' ').trim();
    let query = supabase
      .from('complaints')
      .select(COLUMNS + DETAIL_COLUMNS, { count: 'exact' })
      .eq('status', 'CLOSED')
      .order('closed_at', { ascending: false })
      .range(from, from + pageSize - 1);
    if (term) {
      query = query.or(['complaint_no', 'dealer_name', 'dealer_code', 'invoice_no'].map((column) => `${column}.ilike.*${term}*`).join(','));
    }
    const { data, error, count } = await query;
    fail(error);
    return { rows: data ?? [], total: count ?? 0 };
  },
  // The reporting manager and the level approver this complaint will go to:
  // { manager: { name, level } | null, level: { name, level } | null }.
  async routePreview(complaintId) {
    const { data, error } = await supabase.rpc('complaint_route_preview', { p_complaint: complaintId });
    fail(error);
    return data;
  },
  // Complaints with the reporting manager (level 1). The Coordinator can still edit these
  // until level 1 approves.
  async withManager() {
    const { data, error } = await supabase
      .from('complaints')
      .select(COLUMNS + DETAIL_COLUMNS)
      .eq('status', 'PENDING_MANAGER')
      .order('created_at', { ascending: false })
      .limit(200);
    fail(error);
    return data ?? [];
  },
  // The Primary / Secondary Nature choices that are switched on, in dropdown order
  // (table complaint_natures, migration 20261203130000_complaint_natures.sql).
  async natures() {
    const { data, error } = await supabase
      .from('complaint_natures')
      .select('code, name, needs_termite_certificate')
      .eq('is_active', true)
      .order('sort_order')
      .order('name');
    fail(error);
    return (data ?? []).map((n) => ({ code: n.code, name: n.name, needsTermite: Boolean(n.needs_termite_certificate) }));
  },
  // The active approval bands (amount range -> approving level), lowest first.
  async bands() {
    const { data, error } = await supabase
      .from('complaint_approval_band')
      .select('min_amount, max_amount, manager_level')
      .eq('is_active', true)
      .order('min_amount');
    fail(error);
    return (data ?? []).map((b) => ({ min: Number(b.min_amount), max: b.max_amount === null ? null : Number(b.max_amount), level: b.manager_level }));
  },

  // ── Edit (migration 20261124130000_complaint_edit.sql) ───────────
  // One complaint, read with the same row rules as the list.
  async get(id) {
    const { data, error } = await supabase.from('complaints').select('*').eq('id', id).maybeSingle();
    fail(error);
    return data;
  },
  // The dealer's full details for a saved complaint (migration 20261201130000).
  // Resolves to null when the migration is not applied yet; the screens then show what they have.
  async dealerDetails(id) {
    const { data, error } = await supabase.rpc('complaint_dealer_details', { p_complaint: id });
    if (error) return null;
    return Array.isArray(data) ? data[0] ?? null : data;
  },
  // Every address of a dealer, read-only: [{ source_id, raw }]. Resolves to [] when the
  // migration is not applied yet or the dealer has none, so the screens never break.
  async dealerAddresses(dealerCode) {
    const { data, error } = await supabase.rpc('complaint_dealer_addresses', { p_dealer_code: dealerCode });
    return error ? [] : data ?? [];
  },
  // The same, for a saved complaint (edit page, approval page, PDF).
  async dealerAddressesFor(complaintId) {
    const { data, error } = await supabase.rpc('complaint_dealer_addresses_for', { p_complaint: complaintId });
    return error ? [] : data ?? [];
  },
  // The lines of the complaint's own invoice that are not in the complaint yet, so one can be added
  // while editing (migration 20261202150000). Resolves to null if it could not be read (for example the
  // migration is not applied yet), so the screen can tell that apart from "no other product".
  async addableLines(id) {
    const { data, error } = await supabase.rpc('complaint_addable_lines', { p_complaint: id });
    return error ? null : data ?? [];
  },
  // What the signed-in person may edit now: { canEditComplaint, canEditComment, comment }.
  async editRights(id) {
    const { data, error } = await supabase.rpc('complaint_edit_rights', { p_complaint: id });
    fail(error);
    return data;
  },
  // Every edit made on one complaint, oldest first.
  async editLog(id) {
    const { data, error } = await supabase
      .from('complaint_edit_log')
      .select('id, kind, editor_name, version, changes, edited_at')
      .eq('complaint_id', id)
      .order('edited_at');
    fail(error);
    return data ?? [];
  },
  // The Coordinator's remarks on the edit page. Returns true when they changed.
  async setCoordinatorRemarks(id, remarks) {
    const { data, error } = await supabase.rpc('complaint_set_coordinator_remarks', { p_complaint: id, p_remarks: remarks });
    fail(error);
    return Boolean(data);
  },
  // Saves the remark of the stage the complaint is in, without deciding. An empty remark removes it.
  // Migration 20261208120000_complaint_saved_remarks.sql.
  // `changes` is a list of short lines ("Amount: 5000 → 6500") saved with the remark.
  async saveRemark(id, remarks, changes = []) {
    const { data, error } = await supabase.rpc('complaint_save_remark', { p_complaint: id, p_remarks: remarks, p_changes: changes });
    fail(error);
    return data;
  },
  // The remarks saved so far on a complaint that are not decided yet. Empty before the migration is applied.
  async savedRemarks(id) {
    const { data, error } = await supabase
      .from('complaint_saved_remark')
      .select('id, stage, manager_level, remarks, changes, author_name, saved_at')
      .eq('complaint_id', id)
      .order('saved_at');
    if (error) return [];
    return data ?? [];
  },
  // The approver's own comment, after they approved.
  async editComment(id, comment) {
    const { data, error } = await supabase.rpc('complaint_edit_comment', { p_complaint: id, p_comment: comment });
    fail(error);
    return data;
  },
  // The filer's edit. `invoice`, `photos` and `extras` hold either a stored
  // path (kept as it is) or a File (uploaded to the complaint's folder first).
  async update({ id, amount, remarks, branchRemarks, factoryResponse, physicalVisit, visitDate, lineDefects, addLines, invoice, photos, extras, certificate, termite, video }) {
    const stamp = Date.now();
    let n = 0;
    const store = async (item, label) => {
      if (typeof item === 'string') return item;
      n += 1;
      const path = `${id}/${label}-edit-${stamp}-${n}.${extension(item)}`;
      const { error } = await supabase.storage.from(BUCKET).upload(path, item, { contentType: item.type, upsert: false });
      fail(error);
      return path;
    };
    const invoicePath = await store(invoice, 'invoice');
    const photoPaths = [];
    for (const f of photos) photoPaths.push(await store(f, 'photo'));
    const extraPaths = [];
    if (certificate) extraPaths.push(await store(certificate, CERT_PREFIX));
    for (const f of termite ?? []) extraPaths.push(await store(f, TERMITE_PREFIX));
    // Kept on edit, so saving an edit does not drop the video.
    if (video) extraPaths.push(await store(video, VIDEO_PREFIX));
    for (const f of extras) extraPaths.push(await store(f, 'document'));

    const { data, error } = await supabase.rpc('complaint_update', {
      p_id: id,
      p: {
        amount,
        remarks,
        physical_visit: physicalVisit,
        physical_visit_date: physicalVisit ? visitDate : null,
        line_defects: lineDefects,
        add_lines: addLines ?? [],
        invoice_path: invoicePath,
        photo_paths: photoPaths,
        extra_paths: extraPaths,
      },
    });
    fail(error);
    const saved = await this.setBranchRemarks(id, branchRemarks ?? '', true);
    const response = await this.setFactoryResponse(id, factoryResponse ?? '', true);
    return { ...data, changed: Boolean(data?.changed || saved?.changed || response?.changed) };
  },
  // Branch remarks (migration 20261126120000_complaint_branch_remarks.sql). `isEdit`
  // false is the first save after filing: nothing is logged.
  async setBranchRemarks(id, remarks, isEdit = true) {
    const { data, error } = await supabase.rpc('complaint_set_branch_remarks', { p_complaint: id, p_remarks: remarks, p_is_edit: isEdit });
    fail(error);
    return data;
  },
  // Factory response: '', SATISFIED or DISSATISFIED (migration 20261126130000_complaint_factory_response.sql).
  async setFactoryResponse(id, response, isEdit = true) {
    const { data, error } = await supabase.rpc('complaint_set_factory_response', { p_complaint: id, p_response: response, p_is_edit: isEdit });
    fail(error);
    return data;
  },
  // Termite answers (migration 20261215130000_complaint_termite_checks.sql):
  // { moisture, seepage, other_brands, other_brands_affected }, each 'YES' or 'NO'.
  async setTermiteChecks(id, checks, isEdit = true) {
    const { data, error } = await supabase.rpc('complaint_set_termite_checks', { p_complaint: id, p_checks: checks ?? {}, p_is_edit: isEdit });
    fail(error);
    return data;
  },
  // The saved termite answers of one complaint, or null. Read on its own so the complaint
  // still opens if the column is not there yet.
  async termiteChecks(id) {
    const { data, error } = await supabase.from('complaints').select('termite_checks').eq('id', id).maybeSingle();
    fail(error);
    return data?.termite_checks ?? null;
  },
  // TEMPORARY test routing (migration 20261203160000_complaint_test_route.sql).
  async testRoute() {
    const { data, error } = await supabase.rpc('complaint_test_route_get');
    fail(error);
    return data ?? [];
  },
  async saveTestRoute(picks) {
    const { error } = await supabase.rpc('complaint_test_route_save', { p: picks });
    fail(error);
  },
  async clearTestRoute() {
    const { error } = await supabase.rpc('complaint_test_route_clear');
    fail(error);
  },
  settings: () => invokeApprovals('settings'),
  saveSettings: ({ bands, memberIds, coordinatorIds, factoryIds }) => invokeApprovals('save_settings', { bands, memberIds, coordinatorIds, factoryIds }),
};
