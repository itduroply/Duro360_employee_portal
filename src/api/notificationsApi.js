import { supabase } from '../lib/supabaseClient';

// Notifications sent from the Console. Table and rules:
// supabase/migrations/20261130130000_add_notifications.sql
const COLUMNS =
  'id, title, message, audience, scope, branches, dealer_codes, status, scheduled_at, sent_at, created_by_name, created_at';

function fail(error) {
  if (error) throw new Error(error.message);
}

function toNotification(row) {
  return {
    id: row.id,
    title: row.title,
    message: row.message,
    audience: row.audience,
    scope: row.scope,
    branches: row.branches || [],
    dealerCodes: row.dealer_codes || [],
    status: row.status,
    scheduledAt: row.scheduled_at,
    sentAt: row.sent_at,
    by: row.created_by_name,
    createdAt: row.created_at,
  };
}

export const notificationsApi = {
  async list() {
    const { data, error } = await supabase.from('notifications').select(COLUMNS).order('created_at', { ascending: false });
    fail(error);
    return data.map(toNotification);
  },

  // Dealers with a portal login: [{ code, name, branch }]
  async dealers() {
    const { data, error } = await supabase.rpc('notification_dealers');
    fail(error);
    return data.map((d) => ({ code: d.dealer_code, name: d.dealer_name, branch: d.selling_branch }));
  },

  // Employee (HR) branches with active logins: [{ branch, people }]
  async employeeBranches() {
    const { data, error } = await supabase.rpc('notification_employee_branches');
    fail(error);
    return data.map((b) => ({ branch: b.branch, people: b.people }));
  },

  async employeeCount() {
    const { data, error } = await supabase.rpc('notification_employee_count');
    fail(error);
    return data;
  },

  // status: 'Sent' | 'Scheduled' | 'Draft'
  async create({ title, message, audience, scope, branches, dealerCodes, status, scheduledAt, byName }) {
    const { error } = await supabase.from('notifications').insert({
      title: title.trim(),
      message: message.trim(),
      audience,
      scope,
      branches: scope === 'BRANCH' ? branches : [],
      dealer_codes: audience === 'DEALERS' && scope === 'SELECTED' ? dealerCodes : [],
      status,
      scheduled_at: status === 'Scheduled' ? scheduledAt : null,
      sent_at: status === 'Sent' ? new Date().toISOString() : null,
      created_by_name: byName || null,
    });
    fail(error);
  },

  async remove(id) {
    const { error } = await supabase.from('notifications').delete().eq('id', id);
    fail(error);
  },
};
