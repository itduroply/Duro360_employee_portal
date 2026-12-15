// Shared sums and checks for the Review Desk.
// Input is the list from expenseApi.reviewClaims(): claims with `dbLines` (rows of expense_claim_line).

export const ACCOUNT_HEADS = ['Travelling', 'Conveyance', 'Vehicle Maintenance', 'Marketing & Selling', 'Sales Promotion', 'Other'];

// Month key (YYYY-MM) of a claim: the day it was submitted, in IST.
export const monthOf = (iso) => (iso ? new Date(new Date(iso).getTime() + 5.5 * 3600000).toISOString().slice(0, 7) : '');
export const monthLabel = (ym) => (ym ? new Date(`${ym}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) : '—');


// Amount Accounts pays: total less what the company paid (advance is adjusted on the server at payment).
export const toPay = (c) => Math.max(0, (c.total || 0) - (c.ticketPaid || 0) - (c.hotelPaid || 0));

// Spend of one claim split by account head. Daily allowance (total minus lines) goes to Travelling.
export function spendByHead(claim) {
  const out = {};
  let lines = 0;
  for (const l of claim.dbLines || []) {
    const head = ACCOUNT_HEADS.includes(l.account_head) ? l.account_head : 'Other';
    const amt = Number(l.amount) || 0;
    out[head] = (out[head] || 0) + amt;
    lines += amt;
  }
  const rest = (claim.total || 0) - lines;
  if (rest > 0.5) out.Travelling = (out.Travelling || 0) + rest;
  return out;
}

// Claims that still count as spend: submitted and not rejected.
export const liveClaims = (claims) => claims.filter((c) => c.status !== 'Rejected' && c.status !== 'Draft');

/**
 * Lines that may be the same expense claimed twice: same employee, same expense type,
 * same date and same amount; or the same bill file name used twice by one employee.
 * Returns groups: [{ key, reason, items: [{ claim, line }] }].
 */
export function findDuplicates(claims) {
  const groups = new Map();
  const add = (key, reason, item) => {
    if (!groups.has(key)) groups.set(key, { key, reason, items: [] });
    groups.get(key).items.push(item);
  };
  for (const claim of liveClaims(claims)) {
    for (const line of claim.dbLines || []) {
      const amt = Number(line.amount) || 0;
      if (amt <= 0) continue;
      if (line.line_date) add(`s|${claim.employeeCode}|${line.expense_type}|${line.line_date}|${amt}`, 'Same type, date and amount', { claim, line });
      const bill = String(line.bill_name || '').trim().toLowerCase();
      if (bill) add(`b|${claim.employeeCode}|${bill}`, 'Same bill file attached twice', { claim, line });
    }
  }
  return [...groups.values()].filter((g) => g.items.length > 1);
}

// Days a pending claim has waited at its current step.
export function daysWaiting(claim) {
  const acted = (claim.steps || []).map((s) => s.at).filter(Boolean).sort().at(-1);
  const since = acted || claim.submittedAt;
  return since ? Math.max(0, Math.floor((Date.now() - new Date(since).getTime()) / 86400000)) : 0;
}

// The step a claim is at now, as a short name for grouping.
export function stageName(claim) {
  if (claim.status === 'Paid') return 'Paid';
  if (claim.status === 'Rejected') return 'Rejected';
  if (claim.status === 'Returned') return 'Returned';
  const step = (claim.steps || []).find((s) => s.seq === claim.stage);
  if (claim.status === 'Passed') return 'Payment';
  return step?.label ?? 'Reporting Manager';
}

// Download rows as a CSV file (opens in Excel). `columns`: [{ label, value: (row) => any }].
export function downloadCsv(filename, columns, rows) {
  const cell = (v) => {
    const s = v == null ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const text = [columns.map((c) => cell(c.label)).join(','), ...rows.map((r) => columns.map((c) => cell(c.value(r))).join(','))].join('\r\n');
  const blob = new Blob([`﻿${text}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
