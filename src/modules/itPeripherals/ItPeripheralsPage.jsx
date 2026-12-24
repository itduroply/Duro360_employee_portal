import { useCallback, useEffect, useMemo, useState } from 'react';
import Alert from '../../components/common/Alert.jsx';
import { SearchIcon } from '../../components/common/icons.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { STATUSES, fmtDate } from './lib/constants.js';
import { deleteRequisition, getRequisition, listRequisitions, loadAccess, loadColleagues } from './api/itrApi.js';
import { PeriphChips, PersonCell, StatusPill, StepBar, useToasts } from './ui.jsx';
import RequisitionForm from './RequisitionForm.jsx';
import RequisitionDetail from './RequisitionDetail.jsx';
import ItHeadsModal from './ItHeadsModal.jsx';
import { useLiveRefresh } from '../../lib/liveRefresh.js';

const TAB_MINE = 'My Requisitions';
const TAB_PENDING = 'Pending Approvals';
const TAB_ACTED = 'Approved by Me';
const TAB_ALL = 'All Requisitions';
const SCOPE = { [TAB_MINE]: 'mine', [TAB_PENDING]: 'pending', [TAB_ACTED]: 'acted', [TAB_ALL]: 'all' };

// IT Peripherals Requisition: the it-peripherals.html flow on this portal's own tables.
export default function ItPeripheralsPage() {
  const { user: portalUser } = useAuth();
  const { notify, stack } = useToasts();
  const [access, setAccess] = useState(null);
  const [colleagues, setColleagues] = useState([]);
  const [boot, setBoot] = useState({ loading: true, error: '' });
  const [tab, setTab] = useState(TAB_MINE);
  const [mine, setMine] = useState([]);
  const [rows, setRows] = useState([]);
  const [listState, setListState] = useState({ loading: true, error: '' });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [view, setView] = useState({ mode: 'list', id: null, record: null });
  const [showHeads, setShowHeads] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const acc = await loadAccess();
        if (cancelled) return;
        if (!acc?.canUse) {
          setBoot({ loading: false, error: 'You have not been given access to IT Peripherals. Contact the administrator.' });
          return;
        }
        const list = acc.canRaise ? await loadColleagues().catch(() => []) : [];
        if (cancelled) return;
        setColleagues(list);
        setAccess(acc);
        // Approvers with work waiting land on their queue.
        if (!acc.canRaise || acc.pending > 0) setTab(TAB_PENDING);
        setBoot({ loading: false, error: '' });
      } catch (err) {
        if (!cancelled) setBoot({ loading: false, error: err.message });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [portalUser?.id]);

  const refreshAccess = useCallback(() => loadAccess().then(setAccess).catch(() => {}), []);

  // `quiet` reloads without the loading state, and keeps the list if it fails.
  const loadRows = useCallback(async (quiet = false) => {
    if (!quiet) setListState({ loading: true, error: '' });
    try {
      const scope = SCOPE[tab];
      const [tabRows, mineRows] = await Promise.all([listRequisitions(scope), scope === 'mine' ? null : listRequisitions('mine')]);
      setRows(tabRows);
      setMine(mineRows ?? tabRows);
      setListState({ loading: false, error: '' });
    } catch (err) {
      if (!quiet) setListState({ loading: false, error: err.message });
    }
  }, [tab]);

  useEffect(() => {
    if (access && view.mode === 'list') loadRows();
    // Reload when the tab changes or on return to the list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, view.mode, Boolean(access)]);

  // A new or changed requisition shows without a page refresh. The pending count is read again too.
  useLiveRefresh('itr', () => { loadRows(true); refreshAccess(); }, { enabled: Boolean(access) && view.mode === 'list' });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (statusFilter && r.status !== statusFilter) return false;
      if (!q) return true;
      const text = [r.req_number, r.raised_by_name, r.requester_name, r.requester_userid, r.requester_branch, r.status, ...(r.peripherals || []).map((p) => p.type)].join(' ');
      return text.toLowerCase().includes(q);
    });
  }, [rows, search, statusFilter]);

  const openNew = () => {
    setView({ mode: 'form', id: null, record: null });
    window.scrollTo(0, 0);
  };
  const openDetail = (id) => {
    setView({ mode: 'detail', id, record: null });
    window.scrollTo(0, 0);
  };
  const openEdit = (record) => {
    setView({ mode: 'form', id: record.id, record });
    window.scrollTo(0, 0);
  };
  const backToList = () => {
    setView({ mode: 'list', id: null, record: null });
    refreshAccess();
  };

  async function editFromList(id) {
    try {
      const row = await getRequisition(id);
      if (!row?.actions?.edit) return notify('This requisition can no longer be edited.', 'error');
      openEdit(row);
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function removeFromList(r) {
    if (!window.confirm(`Delete draft ${r.req_number}? This cannot be undone.`)) return;
    try {
      await deleteRequisition(r.id);
      notify('Draft deleted', 'success');
      loadRows();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  if (boot.loading) {
    return <div className="rounded-2xl border border-gray-200 bg-white px-6 py-16 text-center text-theme-sm text-gray-400">Loading IT Peripherals…</div>;
  }
  if (boot.error) return <Alert variant="error">{boot.error}</Alert>;

  if (view.mode === 'form') {
    return (
      <>
        <RequisitionForm
          key={view.id ?? 'new'}
          record={view.record}
          access={access}
          colleagues={colleagues}
          notify={notify}
          onBack={() => (view.id ? openDetail(view.id) : backToList())}
          onSaved={(id) => openDetail(id)}
        />
        {stack}
      </>
    );
  }

  if (view.mode === 'detail') {
    return (
      <>
        <RequisitionDetail key={view.id} id={view.id} access={access} notify={notify} onBack={backToList} onEdit={openEdit} onChanged={refreshAccess} />
        {stack}
      </>
    );
  }

  const tabs = [access.canRaise || mine.length ? TAB_MINE : null, TAB_PENDING, TAB_ACTED, access.isIT ? TAB_ALL : null].filter(Boolean);
  const me = access.me || {};
  const roleText = access.isSuperAdmin ? 'Super Admin' : access.isIT ? 'IT Head' : '';
  const isPending = tab === TAB_PENDING;

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-center gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-600" aria-hidden="true">
            <Icon name="laptop" className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-title-sm font-semibold tracking-tight text-gray-900">IT Peripherals</h1>
            <p className="mt-0.5 text-theme-sm text-gray-500">
              {[me.name, me.employeeId, me.branch, roleText].filter(Boolean).join('  ·  ')}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {access.isSuperAdmin && (
            <button
              type="button"
              onClick={() => setShowHeads(true)}
              className="inline-flex h-10 items-center gap-2 rounded-full border border-gray-200 bg-white px-4 text-theme-sm font-medium text-gray-700 transition hover:border-gray-300 hover:bg-gray-50"
            >
              <Icon name="users" className="h-4 w-4 text-gray-500" />
              IT Heads{access.itApproverCount ? ` (${access.itApproverCount})` : ''}
            </button>
          )}
          {access.canRaise && (
            <button
              type="button"
              onClick={openNew}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-brand-500 px-5 text-theme-sm font-medium text-white shadow-theme-xs transition hover:bg-brand-600"
            >
              <Icon name="plus" className="h-4 w-4" />
              New Requisition
            </button>
          )}
        </div>
      </div>

      {access.canRaise && !access.manager && (
        <Alert variant="warning">No reporting manager is set on your profile. You can save drafts, but you cannot submit until the administrator sets it.</Alert>
      )}

      {/* List */}
      <div className="overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-[0_1px_3px_rgba(16,24,40,0.04)]">
        <div className="flex flex-col gap-4 px-5 pt-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex gap-1 overflow-x-auto rounded-full bg-gray-100/80 p-1" role="tablist">
            {tabs.map((t) => {
              const active = t === tab;
              const count = t === TAB_PENDING ? access.pending : 0;
              return (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setTab(t);
                    setStatusFilter('');
                  }}
                  className={`inline-flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-theme-sm font-medium transition ${
                    active ? 'bg-white text-gray-900 shadow-theme-xs' : 'text-gray-500 hover:text-gray-800'
                  }`}
                >
                  {t}
                  {count > 0 && (
                    <span className={`rounded-full px-1.5 py-px text-[11px] font-semibold ${active ? 'bg-brand-500 text-white' : 'bg-brand-50 text-brand-600'}`}>{count}</span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative w-full sm:w-64">
              <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-gray-400">
                <SearchIcon />
              </span>
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search req no, name, item…"
                aria-label="Search requisitions"
                className="h-10 w-full rounded-full border border-transparent bg-gray-100/80 pl-11 pr-4 text-theme-sm text-gray-800 transition placeholder:text-gray-400 focus:border-brand-300 focus:bg-white focus:outline-none focus:ring-4 focus:ring-brand-500/10"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
              className="h-10 rounded-full border border-transparent bg-gray-100/80 pl-4 pr-9 text-theme-sm text-gray-700 transition focus:border-brand-300 focus:bg-white focus:outline-none focus:ring-4 focus:ring-brand-500/10"
            >
              <option value="">All statuses</option>
              {STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>

        {listState.error && (
          <div className="px-5 pt-4 sm:px-6">
            <Alert variant="error">{listState.error}</Alert>
          </div>
        )}

        <div className="custom-scrollbar mt-4 overflow-x-auto">
          <table className="w-full min-w-[820px] text-left">
            <thead>
              <tr className="border-y border-gray-100 bg-gray-50/60">
                <th className={HEAD}>Req No.</th>
                <th className={HEAD}>{tab === TAB_MINE ? 'Request For' : 'Requestor / For'}</th>
                <th className={HEAD}>Peripherals</th>
                <th className={HEAD}>Progress</th>
                <th className={HEAD}>Status</th>
                <th className={`${HEAD} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {listState.loading && (
                <tr>
                  <td colSpan={6} className="px-6 py-16 text-center text-theme-sm text-gray-400">
                    Loading…
                  </td>
                </tr>
              )}
              {!listState.loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-16">
                    <div className="mx-auto flex max-w-xs flex-col items-center text-center">
                      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gray-50 text-gray-400 ring-1 ring-gray-100" aria-hidden="true">
                        <Icon name={isPending ? 'check' : 'inbox'} className="h-6 w-6" />
                      </span>
                      <p className="mt-4 text-theme-sm font-semibold text-gray-800">
                        {rows.length ? 'No requisition matches your search' : isPending ? 'Nothing is waiting for you' : 'No requisitions yet'}
                      </p>
                      <p className="mt-1 text-theme-xs text-gray-500">
                        {rows.length
                          ? 'Try another word or clear the status filter.'
                          : isPending
                            ? 'Requisitions that need your approval will show here.'
                            : 'Your requisitions and their approval progress will show here.'}
                      </p>
                      {!rows.length && tab === TAB_MINE && access.canRaise && (
                        <button
                          type="button"
                          onClick={openNew}
                          className="mt-5 inline-flex h-9 items-center gap-1.5 rounded-full bg-brand-50 px-4 text-theme-sm font-medium text-brand-600 transition hover:bg-brand-100"
                        >
                          <Icon name="plus" className="h-4 w-4" />
                          Raise your first requisition
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )}
              {!listState.loading &&
                filtered.map((r) => {
                  const own = r.submitted_by === me.id;
                  return (
                    <tr key={r.id} className="cursor-pointer transition-colors hover:bg-gray-50/70" onClick={() => openDetail(r.id)}>
                      <td className={CELL}>
                        <p className="font-mono text-theme-sm font-semibold text-gray-800">{r.req_number}</p>
                        <p className="mt-0.5 text-theme-xs text-gray-400">{fmtDate(r.req_date)}</p>
                      </td>
                      <td className={CELL}>
                        <PersonCell raisedBy={r.raised_by_name} raisedById={r.raised_by_userid} requestFor={r.requester_name} requestForId={r.requester_userid} />
                      </td>
                      <td className={CELL}>
                        <PeriphChips items={r.peripherals} />
                        {r.doc_count > 0 && (
                          <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-gray-400">
                            <Icon name="clip" className="h-3 w-3" />
                            {r.doc_count} document{r.doc_count === 1 ? '' : 's'}
                          </p>
                        )}
                      </td>
                      <td className={CELL}>
                        <StepBar record={r} />
                      </td>
                      <td className={CELL}>
                        <StatusPill status={r.status} short />
                      </td>
                      <td className={`${CELL} text-right`} onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1">
                          {isPending ? (
                            <button type="button" onClick={() => openDetail(r.id)} className="h-8 rounded-full bg-brand-500 px-4 text-theme-xs font-medium text-white transition hover:bg-brand-600">
                              Review
                            </button>
                          ) : (
                            <button type="button" onClick={() => openDetail(r.id)} className="h-8 rounded-full border border-gray-200 px-4 text-theme-xs font-medium text-gray-700 transition hover:bg-gray-50">
                              View
                            </button>
                          )}
                          {own && ['Draft', 'Submitted'].includes(r.status) && (
                            <IconButton title="Edit" onClick={() => editFromList(r.id)} icon="edit" />
                          )}
                          {own && r.status === 'Draft' && (
                            <IconButton title="Delete draft" onClick={() => removeFromList(r)} icon="trash" danger />
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
        {!listState.loading && filtered.length > 0 && (
          <div className="border-t border-gray-100 px-5 py-3.5 text-theme-xs text-gray-400 sm:px-6">
            Showing {filtered.length} of {rows.length} requisition{rows.length === 1 ? '' : 's'}
          </div>
        )}
      </div>

      {access.isSuperAdmin && (
        <ItHeadsModal
          open={showHeads}
          notify={notify}
          onClose={() => {
            setShowHeads(false);
            refreshAccess();
          }}
        />
      )}
      {stack}
    </div>
  );
}

const HEAD = 'px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-gray-400 first:pl-6 last:pr-6';
const CELL = 'px-5 py-4 align-middle first:pl-6 last:pr-6';

// Line icons (stroke uses the current text colour).
const ICON_PATHS = {
  laptop: 'M4 6.5A1.5 1.5 0 0 1 5.5 5h13A1.5 1.5 0 0 1 20 6.5V15H4V6.5ZM2.5 18h19',
  users: 'M16 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 17.5V19M10 10.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM20 19v-1.5a3.5 3.5 0 0 0-2.5-3.35M15.5 4.6a3 3 0 0 1 0 5.8',
  plus: 'M12 5v14M5 12h14',
  check: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM8.5 12.2l2.4 2.3 4.6-4.8',
  inbox: 'M4 13.5 6.2 6A1.5 1.5 0 0 1 7.6 5h8.8a1.5 1.5 0 0 1 1.4 1l2.2 7.5V18a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18v-4.5ZM4 13.5h4.5l1 2h5l1-2H20',
  clip: 'M20 11.5 12.4 19a4.6 4.6 0 0 1-6.5-6.5l7.8-7.8a3 3 0 0 1 4.3 4.3l-7.8 7.7a1.5 1.5 0 0 1-2.1-2.1l7.1-7.1',
  edit: 'M4 20h4L18.5 9.5a2.1 2.1 0 0 0-3-3L5 17v3ZM13.5 8.5l3 3',
  trash: 'M4.5 7h15M9.5 7V5h5v2M6.5 7l.8 12a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4l.8-12M10 11v6M14 11v6',
};

function Icon({ name, className = 'h-5 w-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}

function IconButton({ title, icon, onClick, danger = false }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      className={`flex h-8 w-8 items-center justify-center rounded-full text-gray-400 transition ${danger ? 'hover:bg-error-50 hover:text-error-600' : 'hover:bg-gray-100 hover:text-gray-700'}`}
    >
      <Icon name={icon} className="h-4 w-4" />
    </button>
  );
}
