import { supabase } from '../lib/supabaseClient';
import { CITIES, typesFor, fuelTotals, applyPolicy } from '../utils/expensePolicy.js';

// Expense module data: claims, advances, travel requests, approvals and payment.
// Reads go straight to the tables (Row Level Security shows each person only what
// they may open, BRD R-55). Every write goes through a database function in
// supabase/migrations/20261209120000_expense_module.sql, which also applies the
// approval rules. Run that file in the Supabase SQL editor before using this module.

function fail(error) {
  if (!error) return;
  const text = error.message || 'Something went wrong.';
  if (/expense_\w+|relation .*expense/i.test(text) && /does not exist|schema cache|Could not find/i.test(text)) {
    throw new Error('The Expense database is not set up yet. Ask the administrator to run the Expense migration.');
  }
  throw new Error(text);
}

async function uid() {
  const { data } = await supabase.auth.getSession();
  return data?.session?.user?.id;
}

async function rpc(name, args) {
  const { data, error } = await supabase.rpc(name, args);
  fail(error);
  return data;
}

// ---- shape helpers: database row -> the object the screens use ----
const claimFromRow = (r, steps = []) => ({
  ...(r.payload || {}),
  id: r.id,
  number: r.number,
  card: r.card,
  status: r.status,
  result: r.result,
  grade: r.grade,
  purpose: r.purpose ?? r.payload?.purpose ?? '',
  total: Number(r.total) || 0,
  late: r.late,
  stage: r.stage,
  cycle: r.cycle,
  paymentRef: r.payment_ref,
  paymentMode: r.payment_mode,
  paymentDate: r.payment_date,
  paymentNote: r.payment_note,
  paidByName: r.paid_by_name,
  ticketPaid: Number(r.ticket_paid) || 0,
  hotelPaid: Number(r.hotel_paid) || 0,
  netPayable: r.net_payable == null ? null : Number(r.net_payable),
  advanceApplied: Number(r.advance_applied) || 0,
  paidAt: r.paid_at,
  employeeName: r.employee_name,
  employeeCode: r.employee_code,
  userId: r.user_id,
  submittedAt: r.submitted_at,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  steps,
  route: steps.map((s) => s.label),
});
const advanceFromRow = (r, steps = []) => ({
  id: r.id, number: r.number, amount: Number(r.amount), purpose: r.purpose, status: r.status, stage: r.stage,
  issued: Number(r.issued) || 0, adjusted: Number(r.adjusted) || 0, requestedAt: r.requested_at, issuedAt: r.issued_at,
  employeeName: r.employee_name, employeeCode: r.employee_code, steps, route: steps.map((s) => s.label),
});
const travelFromRow = (r, steps = []) => ({
  id: r.id, number: r.number, fromCity: r.from_city, toCity: r.to_city, startDate: r.start_date, endDate: r.end_date,
  purpose: r.purpose, mode: r.mode, needs: r.needs || {}, status: r.status, stage: r.stage, decisionNote: r.decision_note,
  createdAt: r.created_at, employeeName: r.employee_name, employeeCode: r.employee_code, steps, route: steps.map((s) => s.label),
});
const stepFromRow = (s) => ({
  id: s.id, seq: s.seq, label: s.label, role: s.step_role, kind: s.step_kind || 'approve', state: s.state, by: s.acted_by_name,
  byCode: s.acted_by_code, at: s.acted_at, comment: s.comment, checks: s.checks,
});

// Rows come in pages of 1000; read them all.
async function readAll(build) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await build().range(from, from + 999);
    fail(error);
    out.push(...(data || []));
    if (!data || data.length < 1000) return out;
  }
}

async function stepsFor(kind, ids) {
  if (!ids.length) return {};
  const { data, error } = await supabase.from('expense_step').select('*').eq('kind', kind).in('ref_id', ids).order('seq');
  fail(error);
  const by = {};
  (data || []).forEach((s) => { (by[s.ref_id] ||= []).push(stepFromRow(s)); });
  return by;
}

// Base city for the From field comes from the HR sub-branch (BRD 8.2.1, field 6).
function baseCityOf(subBranch, branch) {
  const find = (text) => CITIES.find((c) => c.name.toLowerCase() === String(text || '').trim().toLowerCase())?.name;
  return find(subBranch) || find(branch) || CITIES.find((c) => String(subBranch || '').toLowerCase().includes(c.name.toLowerCase()))?.name || '';
}

// Adds the account head to each line. A monthly fuel claim sends its day grid as 'fuel' lines,
// the extra km line and the maintenance lines, so registers and reviewers see every amount.
const withHeads = (claim) => {
  const lines = claim.kind === 'fuel' ? fuelTotals(claim).lines : claim.lines || [];
  const types = typesFor(claim);
  return { ...claim, lines: lines.map((l) => ({ ...l, head: types.find((t) => t.key === l.type)?.head ?? null })) };
};

const petrolFromRow = (r) => ({ id: r.id, city: r.city || '', state: r.state, rate: Number(r.rate), rateDate: r.rate_date, source: r.source, updatedAt: r.updated_at });
const policyFromRow = (r) => ({ version: r.version, effectiveFrom: r.effective_from, params: r.params, note: r.note, updatedByName: r.updated_by_name, createdAt: r.created_at });

// The latest policy version is loaded once and put in place of the built-in values.
let policyLoad = null;

export const expenseApi = {
  // ---- who am I: grade, base city and roles come from the HR data, nobody types them (R-52) ----
  async getProfile() {
    const p = await rpc('expense_get_profile');
    if (!p) throw new Error('No employee profile found for this account.');
    return {
      employeeCode: p.employeeCode, name: p.name, grade: p.grade, rawGrade: p.rawGrade,
      baseCity: baseCityOf(p.subBranch, p.branch), subBranch: p.subBranch, branch: p.branch, managerName: p.managerName,
      department: p.department || '', designation: p.designation || '', vehicle: p.vehicle || null,
      roles: p.roles || [], isAdmin: Boolean(p.isAdmin), hasReports: Boolean(p.hasReports),
      policyAdmin: Boolean(p.policyAdmin || p.isAdmin),
    };
  },

  // ---- policy and setup (HR) ----
  // Loads the latest policy version once and applies it. Before the migration runs, the built-in values stay.
  ensurePolicy(force = false) {
    if (!policyLoad || force) {
      policyLoad = supabase.from('expense_policy').select('*').order('version', { ascending: false }).limit(1).maybeSingle()
        .then(({ data, error }) => {
          if (error || !data) return null;
          applyPolicy(data.params);
          return policyFromRow(data);
        })
        .catch(() => null);
    }
    return policyLoad;
  },
  async policyVersions() {
    const { data, error } = await supabase.from('expense_policy').select('*').order('version', { ascending: false });
    fail(error);
    return (data || []).map(policyFromRow);
  },
  async savePolicy(params, effectiveFrom, note) {
    const row = await rpc('expense_policy_save', { p_params: params, p_effective: effectiveFrom, p_note: note || null });
    await this.ensurePolicy(true);
    return policyFromRow(row);
  },
  async petrolRates() {
    const { data, error } = await supabase.from('expense_petrol_rate').select('*').order('state').order('city');
    fail(error);
    return (data || []).map(petrolFromRow);
  },
  async savePetrolRate(row) {
    return petrolFromRow(await rpc('expense_petrol_save', { p: row }));
  },
  async deletePetrolRate(id) {
    await rpc('expense_petrol_delete', { p_id: id });
  },
  async importPetrolRates(rows, source) {
    return rpc('expense_petrol_import', { p_rows: rows, p_source: source || null });
  },
  async policyEmployees() {
    return (await rpc('expense_policy_employees')) || [];
  },
  async saveVehicle(employeeCode, vehicle) {
    await rpc('expense_vehicle_save', { p: { employeeCode, vehicle } });
  },
  async roleHolders() {
    return (await rpc('expense_policy_role_holders')) || [];
  },

  // ---- claims ----
  async listClaims() {
    const { data, error } = await supabase.from('expense_claim').select('*').eq('user_id', await uid()).order('created_at', { ascending: false });
    fail(error);
    const steps = await stepsFor('claim', (data || []).map((r) => r.id));
    return (data || []).map((r) => claimFromRow(r, steps[r.id] || []));
  },
  async getClaim(id) {
    const { data, error } = await supabase.from('expense_claim').select('*').eq('id', id).maybeSingle();
    fail(error);
    if (!data) return null;
    const steps = await stepsFor('claim', [id]);
    return claimFromRow(data, steps[id] || []);
  },
  async saveClaim(claim) {
    const row = await rpc('expense_save_claim', { p: withHeads(claim) });
    return claimFromRow(row);
  },
  async submitClaim(claim, { result, total }) {
    const saved = await rpc('expense_save_claim', { p: withHeads({ ...claim, total }) });
    const submit = saved.status === 'Returned'
      ? await rpc('expense_resubmit_claim', { p_id: saved.id, p_result: result, p_total: total })
      : await rpc('expense_submit_claim', { p_id: saved.id, p_result: result, p_total: total });
    return claimFromRow(submit);
  },
  async deleteDraft(id) {
    await rpc('expense_delete_draft', { p_id: id });
  },
  async history(kind, id) {
    const { data, error } = await supabase.from('expense_audit').select('at, actor_name, action, detail').eq('ref_kind', kind).eq('ref_id', id).order('at');
    fail(error);
    return (data || []).map((h) => ({ at: h.at, by: h.actor_name, action: h.action, note: h.detail }));
  },
  async claimLines(id) {
    const { data, error } = await supabase.from('expense_claim_line').select('*').eq('claim_id', id).order('seq');
    fail(error);
    return data || [];
  },

  // ---- advances ----
  async listAdvances() {
    const { data, error } = await supabase.from('expense_advance').select('*').eq('user_id', await uid()).order('requested_at', { ascending: false });
    fail(error);
    const steps = await stepsFor('advance', (data || []).map((r) => r.id));
    return (data || []).map((r) => advanceFromRow(r, steps[r.id] || []));
  },
  async requestAdvance({ amount, purpose }) {
    return advanceFromRow(await rpc('expense_request_advance', { p_amount: Number(amount), p_purpose: purpose }));
  },
  async resubmitAdvance(id, { amount, purpose }) {
    return advanceFromRow(await rpc('expense_resubmit_advance', { p_id: id, p_amount: Number(amount), p_purpose: purpose }));
  },
  // Balance = issued less adjusted (BRD rule R-50).
  advanceBalance: (advances) => advances.reduce((s, a) => s + (a.issued || 0) - (a.adjusted || 0), 0),

  // ---- travel requests ----
  async listTravel() {
    const { data, error } = await supabase.from('expense_travel').select('*').eq('user_id', await uid()).order('created_at', { ascending: false });
    fail(error);
    const steps = await stepsFor('travel', (data || []).map((r) => r.id));
    return (data || []).map((r) => travelFromRow(r, steps[r.id] || []));
  },
  async requestTravel(request) {
    return travelFromRow(await rpc('expense_request_travel', { p: request }));
  },

  // ---- approvals and payment ----
  async inbox() {
    return (await rpc('expense_inbox')) || [];
  },
  // Full record of something waiting for me: claim with lines, route and history.
  async getForReview(kind, id) {
    const table = { claim: 'expense_claim', advance: 'expense_advance', travel: 'expense_travel' }[kind];
    const { data, error } = await supabase.from(table).select('*').eq('id', id).maybeSingle();
    fail(error);
    if (!data) return null;
    const steps = (await stepsFor(kind, [id]))[id] || [];
    const history = await this.history(kind, id);
    if (kind === 'claim') return { kind, ...claimFromRow(data, steps), history };
    if (kind === 'advance') return { kind, ...advanceFromRow(data, steps), history };
    return { kind, ...travelFromRow(data, steps), history };
  },
  async decide(kind, id, action, comment, checks) {
    await rpc('expense_decide', { p_kind: kind, p_id: id, p_action: action, p_comment: comment || null, p_checks: checks || {} });
  },
  // Claim: Accounts Level 1 marks the payment done. details = { reference, mode, date, note }.
  // Advance: the Finance Controller issues it (details not used).
  async pay(kind, id, details = {}) {
    return rpc('expense_pay', { p_kind: kind, p_id: id, p_details: details });
  },

  // ---- reviewer views (HR, HR Head, Accounts, Super Admin). Row Level Security decides what comes back. ----
  // Every submitted claim with its lines and steps, for the dashboard, desks and reports.
  async reviewClaims() {
    const rows = await readAll(() => supabase.from('expense_claim').select('*').neq('status', 'Draft').order('submitted_at', { ascending: false }));
    const ids = rows.map((r) => r.id);
    const lines = [];
    const steps = {};
    // 150 claims at a time keeps the steps (5 a claim) under the 1000-row page.
    for (let i = 0; i < ids.length; i += 150) {
      const part = ids.slice(i, i + 150);
      lines.push(...await readAll(() => supabase.from('expense_claim_line').select('*').in('claim_id', part).order('seq')));
      Object.assign(steps, await stepsFor('claim', part));
    }
    const byClaim = {};
    lines.forEach((l) => { (byClaim[l.claim_id] ||= []).push(l); });
    return rows.map((r) => ({ ...claimFromRow(r, steps[r.id] || []), dbLines: byClaim[r.id] || [] }));
  },
  // Claims the signed-in person has already acted on (approved, returned, rejected or paid), newest first.
  async doneByMe(code) {
    if (!code) return [];
    const steps = await readAll(() => supabase.from('expense_step').select('*').eq('kind', 'claim').eq('acted_by_code', code).order('acted_at', { ascending: false }));
    if (!steps.length) return [];
    const ids = [...new Set(steps.map((s) => s.ref_id))];
    const claims = {};
    for (let i = 0; i < ids.length; i += 150) {
      const { data, error } = await supabase.from('expense_claim').select('*').in('id', ids.slice(i, i + 150));
      fail(error);
      (data || []).forEach((r) => { claims[r.id] = claimFromRow(r); });
    }
    return steps.filter((s) => claims[s.ref_id]).map((s) => ({ step: stepFromRow(s), claim: claims[s.ref_id] }));
  },

  // ---- Super Admin ----
  // HR, HR Head, Accounts Level 1 and Level 2 teams: [{ role, employeeCode, name }].
  async adminTeam() {
    return (await rpc('expense_admin_team')) || [];
  },
  // teams: { HR: [codes], HR_HEAD: [codes], ACCOUNTS_L1: [codes], ACCOUNTS_L2: [codes] }. Saves all at once.
  async saveAdminTeam(teams) {
    await rpc('expense_admin_save_team', { p: teams });
  },
  // Every submitted claim, with the step it is at and who it is waiting with.
  async adminClaims() {
    return (await rpc('expense_admin_claims')) || [];
  },
};
