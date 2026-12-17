import { useCallback, useEffect, useMemo, useState } from 'react';
import Alert from '../../components/common/Alert.jsx';
import Button from '../../components/common/Button.jsx';
import { SearchIcon } from '../../components/common/icons.jsx';
import TabBar from '../../components/ModulePage/TabBar.jsx';
import { TABLE_WRAPPER, TABLE, TABLE_HEAD, TH, TABLE_ROW, TD, TABLE_EMPTY } from '../../components/common/tableStyles.js';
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

  const kpi = useMemo(() => {
    const count = (fn) => mine.filter(fn).length;
    return {
      total: mine.length,
      inApproval: count((r) => ['Submitted', 'Approved by Branch Manager', 'Approved by IT'].includes(r.status)),
      issued: count((r) => r.status === 'Issued'),
    };
  }, [mine]);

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
    <div className="flex flex-col gap-5">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-theme-sm">
        <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-brand-50" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-20 right-32 h-40 w-40 rounded-full bg-brand-25" aria-hidden="true" />
        <div className="relative flex flex-col gap-4 px-6 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-400 to-brand-600 text-2xl shadow-theme-md" aria-hidden="true">
              💻
            </span>
            <div>
              <h1 className="text-title-sm font-semibold text-gray-800">IT Peripherals</h1>
              <p className="text-theme-sm text-gray-500">
                {[me.name, me.employeeId, me.branch, roleText].filter(Boolean).join(' · ')}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {access.isSuperAdmin && (
              <Button variant="secondary" size="sm" onClick={() => setShowHeads(true)}>
                IT Heads{access.itApproverCount ? ` (${access.itApproverCount})` : ''}
              </Button>
            )}
            {access.canRaise && (
              <Button size="sm" onClick={openNew}>
                + New Requisition
              </Button>
            )}
          </div>
        </div>
      </div>

      {access.canRaise && !access.manager && (
        <Alert variant="warning">No reporting manager is set on your profile. You can save drafts, but you cannot submit until the administrator sets it.</Alert>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="My Requisitions" value={kpi.total} icon="📋" tone="bg-gray-100 text-gray-600" />
        <Kpi label="In Approval" value={kpi.inApproval} icon="⏳" tone="bg-warning-50 text-warning-600" />
        <Kpi label="Issued" value={kpi.issued} icon="✅" tone="bg-success-50 text-success-600" />
        <Kpi
          label="Waiting for You"
          value={access.pending}
          icon="🔔"
          tone="bg-brand-50 text-brand-600"
          highlight={access.pending > 0}
          onClick={access.pending > 0 ? () => setTab(TAB_PENDING) : undefined}
        />
      </div>

      {/* List */}
      <div className={TABLE_WRAPPER}>
        <div className="flex flex-col gap-3 border-b border-gray-100 px-5 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <TabBar
            tabs={tabs.map((t) => (t === TAB_PENDING && access.pending > 0 ? `${t} (${access.pending})` : t))}
            active={isPending && access.pending > 0 ? `${TAB_PENDING} (${access.pending})` : tab}
            onChange={(t) => {
              setTab(t.startsWith(TAB_PENDING) ? TAB_PENDING : t);
              setStatusFilter('');
            }}
          />
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative w-full sm:w-72">
              <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-gray-400">
                <SearchIcon />
              </span>
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search req no, name, item…"
                aria-label="Search requisitions"
                className="h-10 w-full rounded-full border border-gray-200 bg-gray-50 pl-11 pr-4 text-theme-sm text-gray-800 placeholder:text-gray-400 focus:border-brand-300 focus:bg-white focus:outline-none focus:ring-3 focus:ring-brand-500/10"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
              className="h-10 rounded-full border border-gray-200 bg-white px-4 text-theme-sm text-gray-700 focus:border-brand-300 focus:outline-none focus:ring-3 focus:ring-brand-500/10"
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

        <div className="custom-scrollbar overflow-x-auto">
          <table className={TABLE}>
            <thead className={TABLE_HEAD}>
              <tr>
                <th className={TH}>Req No.</th>
                <th className={TH}>{tab === TAB_MINE ? 'Request For' : 'Requestor / For'}</th>
                <th className={TH}>Peripherals</th>
                <th className={TH}>Progress</th>
                <th className={TH}>Status</th>
                <th className={`${TH} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {listState.loading && (
                <tr>
                  <td colSpan={6} className={TABLE_EMPTY}>
                    Loading…
                  </td>
                </tr>
              )}
              {!listState.loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-14 text-center">
                    <p className="text-3xl" aria-hidden="true">{isPending ? '🎉' : '🗂️'}</p>
                    <p className="mt-2 text-theme-sm font-medium text-gray-700">
                      {rows.length ? 'No requisition matches your search.' : isPending ? 'Nothing is waiting for you.' : 'No requisitions yet.'}
                    </p>
                    {!rows.length && tab === TAB_MINE && access.canRaise && (
                      <button type="button" onClick={openNew} className="mt-2 text-theme-sm font-medium text-brand-600 hover:underline">
                        Raise your first requisition →
                      </button>
                    )}
                  </td>
                </tr>
              )}
              {!listState.loading &&
                filtered.map((r) => {
                  const own = r.submitted_by === me.id;
                  return (
                    <tr key={r.id} className={`${TABLE_ROW} cursor-pointer`} onClick={() => openDetail(r.id)}>
                      <td className={TD}>
                        <p className="font-mono text-theme-sm font-medium text-brand-600">{r.req_number}</p>
                        <p className="text-theme-xs text-gray-400">{fmtDate(r.req_date)}</p>
                      </td>
                      <td className={TD}>
                        <PersonCell raisedBy={r.raised_by_name} raisedById={r.raised_by_userid} requestFor={r.requester_name} requestForId={r.requester_userid} />
                      </td>
                      <td className={TD}>
                        <PeriphChips items={r.peripherals} />
                        {r.doc_count > 0 && <p className="mt-1 text-[11px] text-gray-400">📎 {r.doc_count} document{r.doc_count === 1 ? '' : 's'}</p>}
                      </td>
                      <td className={TD}>
                        <StepBar record={r} />
                      </td>
                      <td className={TD}>
                        <StatusPill status={r.status} short />
                      </td>
                      <td className={`${TD} text-right`} onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-end gap-1.5">
                          {isPending ? (
                            <Button size="sm" onClick={() => openDetail(r.id)}>
                              Review
                            </Button>
                          ) : (
                            <Button variant="secondary" size="sm" onClick={() => openDetail(r.id)}>
                              View
                            </Button>
                          )}
                          {own && ['Draft', 'Submitted'].includes(r.status) && (
                            <Button variant="secondary" size="sm" title="Edit" onClick={() => editFromList(r.id)}>
                              ✎
                            </Button>
                          )}
                          {own && r.status === 'Draft' && (
                            <Button variant="secondary" size="sm" title="Delete draft" className="!text-error-600" onClick={() => removeFromList(r)}>
                              ✕
                            </Button>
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
          <div className="border-t border-gray-100 px-5 py-3 text-theme-xs text-gray-400 sm:px-6">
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

function Kpi({ label, value, icon, tone, highlight = false, onClick }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`group flex animate-fade-in-up items-center gap-4 rounded-2xl border bg-white px-5 py-4 text-left shadow-theme-xs transition ${
        highlight ? 'border-brand-200 ring-2 ring-brand-500/10' : 'border-gray-200'
      } ${onClick ? 'hover:-translate-y-0.5 hover:shadow-theme-md' : ''}`}
    >
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-lg transition-transform group-hover:scale-110 ${tone}`} aria-hidden="true">
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-theme-xs font-medium text-gray-500">{label}</span>
        <span className={`block text-2xl font-semibold ${highlight ? 'text-brand-600' : 'text-gray-800'}`}>{value ?? 0}</span>
      </span>
    </Tag>
  );
}
