import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ModulePage from '../../components/ModulePage/ModulePage.jsx';
import Alert from '../../components/common/Alert.jsx';
import Button from '../../components/common/Button.jsx';
import Modal from '../../components/common/Modal.jsx';
import { SearchIcon } from '../../components/common/icons.jsx';
import { TABLE_WRAPPER, TABLE, TABLE_HEAD, TH, TABLE_ROW, TD, TABLE_EMPTY } from '../../components/common/tableStyles.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { DELETABLE, statusText } from './lib/constants.js';
import { buildPrintHtml } from './lib/printHtml.js';
import { activityLog, deleteApplication, getApplication, listApplications, loadAccess, loadPeople } from './api/cvrApi.js';
import { Pill } from './ui.jsx';
import RequisitionForm from './RequisitionForm.jsx';
import VendorForm from './VendorForm.jsx';
import ApproversModal from './ApproversModal.jsx';
import { useLiveRefresh } from '../../lib/liveRefresh.js';

const TOAST_TONE = { success: 'text-success-600', error: 'text-error-600', info: 'text-brand-600' };
const TOAST_MARK = { success: '✓', error: '✕', info: 'ℹ' };

// Customer/Vendor Requisition. partyType 'Customer' is the flow of Cust-Ven-C.html,
// 'Vendor' the flow of Ven-V.html. Both live in cvr_applications; the database keeps them apart.
export default function CustomerRequisitionPage({ partyType = 'Customer' }) {
  const isVendor = partyType === 'Vendor';
  const moduleTitle = isVendor ? 'Vendor Requisition' : 'Customer Requisition';
  const { user: portalUser } = useAuth();
  const [session, setSession] = useState(null); // { me, isSuperAdmin, approvalType, canUse, missingApprovers }
  const [people, setPeople] = useState([]);
  const [boot, setBoot] = useState({ loading: true, error: '' });
  const [apps, setApps] = useState([]);
  const [listState, setListState] = useState({ loading: true, error: '' });
  const [search, setSearch] = useState('');
  const [view, setView] = useState({ mode: 'list', record: null });
  const [printHtml, setPrintHtml] = useState('');
  const [history, setHistory] = useState(null); // { title, rows, error, loading }
  const [showApprovers, setShowApprovers] = useState(false);
  const [toasts, setToasts] = useState([]);
  const frameRef = useRef(null);

  const notify = useCallback((msg, type = 'info') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, msg, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000);
  }, []);

  // What may the signed-in person do here? Read again on return to the list, so a change in approvers shows.
  const refreshAccess = useCallback(async () => {
    const access = await loadAccess();
    setSession(access);
    return access;
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const access = await loadAccess();
        if (cancelled) return;
        if (!access?.canUse) {
          setBoot({ loading: false, error: 'You have not been given access to Customer/Vendor Requisition. Contact the administrator.' });
          return;
        }
        // Customer and Vendor are given separately. (Before the split SQL runs, both flags are missing: allow.)
        const typeOk = partyType === 'Vendor' ? access.canVendor : access.canCustomer;
        if (typeOk === false) {
          setBoot({ loading: false, error: `You have not been given access to ${partyType} Requisition. Contact the administrator.` });
          return;
        }
        const list = await loadPeople().catch(() => []);
        if (cancelled) return;
        setPeople(list);
        setSession(access);
        setBoot({ loading: false, error: '' });
      } catch (err) {
        if (!cancelled) setBoot({ loading: false, error: err.message });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [portalUser?.id]);

  // `quiet` reloads without the loading state, and keeps the list if it fails.
  const loadApps = useCallback(async (quiet = false) => {
    if (!quiet) setListState({ loading: true, error: '' });
    try {
      const [, rows] = await Promise.all([refreshAccess().catch(() => null), listApplications(partyType)]);
      setApps(rows);
      setListState({ loading: false, error: '' });
    } catch (err) {
      if (!quiet) setListState({ loading: false, error: err.message });
    }
  }, [refreshAccess, partyType]);

  useEffect(() => {
    if (session && view.mode === 'list') loadApps();
    // Reload when returning to the list, not on every session change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.mode, Boolean(session)]);

  // A new or changed requisition shows without a page refresh.
  useLiveRefresh('cvr', () => loadApps(true), { enabled: Boolean(session) && view.mode === 'list' });

  const isOwn = useCallback((r) => String(r?.submitted_by_user_id) === String(session?.me?.id), [session]);
  // The Super Admin and approvers open every record; everyone else their own. The database checks this again.
  const myApproval = isVendor ? session?.vendorApprovalType : session?.approvalType;
  const canEditRecord = useCallback((r) => Boolean(session && r && (session.isSuperAdmin || myApproval || isOwn(r))), [session, myApproval, isOwn]);
  const canDeleteRecord = useCallback((r) => Boolean(session && r && DELETABLE.includes(r.status) && (session.isSuperAdmin || isOwn(r))), [session, isOwn]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return apps;
    return apps.filter((r) => [r.app_number, r.party_name, r.category, r.zone, r.vendor_group, r.billing_city, r.vendor_code, r.status, statusText(r.status, partyType)].some((v) => String(v || '').toLowerCase().includes(q)));
  }, [apps, search, partyType]);

  const personName = (id) => people.find((p) => String(p.id) === String(id))?.label || '';

  async function fresh(id) {
    const row = await getApplication(id);
    if (!row) throw new Error('Could not load record');
    return row;
  }

  async function openEdit(id) {
    try {
      const row = await fresh(id);
      if (!row.can_edit) return notify('You do not have permission to edit this application.', 'error');
      setView({ mode: 'form', record: row });
      window.scrollTo(0, 0);
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  // After a submit or a decision: show the request again, with its stepper. Otherwise the list.
  async function afterSave(id) {
    if (id) {
      try {
        const row = await fresh(id);
        setView({ mode: 'form', record: row });
        window.scrollTo(0, 0);
        loadApps(true);
        return;
      } catch {
        // fall through to the list
      }
    }
    setView({ mode: 'list', record: null });
  }

  function openNew() {
    setView({ mode: 'form', record: null });
    window.scrollTo(0, 0);
  }

  async function print(id) {
    try {
      const row = await fresh(id);
      setPrintHtml(buildPrintHtml(row, { salesPersonName: personName(row.sales_person_id) }));
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function excel(id) {
    try {
      const row = await fresh(id);
      // The spreadsheet library loads only when someone downloads.
      const { downloadExcel } = await import('./lib/excel.js');
      const createdBy = `${row.submitted_by_employee_id || ''} - ${row.submitted_by_name || ''}`;
      const name = downloadExcel(row, { salesPersonName: personName(row.sales_person_id), createdBy });
      notify(`Excel downloaded: ${name}`, 'success');
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function remove(r) {
    if (!window.confirm('Delete this application? Cannot be undone.')) return;
    try {
      await deleteApplication(r.id);
      notify('Application deleted', 'success');
      loadApps();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function showHistory(r) {
    setHistory({ title: `Activity history — ${r.app_number || ''}`, rows: [], loading: true, error: '' });
    try {
      const rows = await activityLog(r.id);
      setHistory((h) => ({ ...h, rows, loading: false }));
    } catch (err) {
      setHistory((h) => ({ ...h, loading: false, error: err.message }));
    }
  }

  const toastStack = (
    <div className="fixed bottom-5 right-5 z-[100000] flex flex-col gap-2">
      {toasts.map((t) => (
        <div key={t.id} className="flex max-w-sm animate-fade-in-up items-start gap-2 rounded-xl border border-gray-200 bg-white px-4 py-3 text-theme-sm text-gray-700 shadow-theme-lg">
          <span className={`font-bold ${TOAST_TONE[t.type]}`}>{TOAST_MARK[t.type]}</span>
          <span>{t.msg}</span>
        </div>
      ))}
    </div>
  );

  if (boot.loading) {
    return (
      <ModulePage title={moduleTitle} live>
        <div className={`${TABLE_WRAPPER} ${TABLE_EMPTY}`}>Loading…</div>
      </ModulePage>
    );
  }
  if (boot.error) {
    return (
      <ModulePage title={moduleTitle} live>
        <Alert variant="error">{boot.error}</Alert>
      </ModulePage>
    );
  }

  if (view.mode === 'form' && isVendor) {
    return (
      <>
        <VendorForm
          key={view.record ? `${view.record.id}-${view.record.status}` : 'new'}
          record={view.record}
          session={session}
          people={people}
          notify={notify}
          onBack={() => setView({ mode: 'list', record: null })}
          onSaved={afterSave}
        />
        {toastStack}
      </>
    );
  }

  if (view.mode === 'form') {
    return (
      <>
        <RequisitionForm
          key={view.record ? `${view.record.id}-${view.record.status}` : 'new'}
          record={view.record}
          session={session}
          people={people}
          notify={notify}
          onBack={() => setView({ mode: 'list', record: null })}
          onSaved={afterSave}
          onPrint={print}
          onExcel={excel}
        />
        <PrintPreview html={printHtml} frameRef={frameRef} onClose={() => setPrintHtml('')} />
        {toastStack}
      </>
    );
  }

  const { me, isSuperAdmin } = session;
  const missing = (isVendor ? session.vendorMissingApprovers : session.missingApprovers) || [];
  const roleText = isSuperAdmin ? 'Super Admin' : myApproval ? `Approver (${myApproval})` : '';
  const actions = [{ label: isVendor ? '+ New Vendor' : '+ New Application', variant: 'primary', onClick: openNew }];
  if (isSuperAdmin) actions.unshift({ label: 'Approvers', variant: 'secondary', onClick: () => setShowApprovers(true) });

  return (
    <ModulePage
      title={isVendor ? 'Vendor Requisitions' : 'Customer Requisitions'}
      description={[me?.name, me?.employeeId, roleText].filter(Boolean).join(' · ')}
      live
      actions={actions}
    >
      {missing.length > 0 && (
        <Alert variant="warning">
          No approver is set up for: {missing.join(', ')}. Applications cannot be submitted until {isSuperAdmin ? 'you add them under Approvers' : 'the Super Admin adds them'}.
        </Alert>
      )}
      {listState.error && <Alert variant="error">{listState.error}</Alert>}

      <div className={TABLE_WRAPPER}>
        <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="relative w-full sm:w-96">
            <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-gray-400">
              <SearchIcon />
            </span>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, app no, status…"
              aria-label="Search applications"
              className="h-10 w-full rounded-full border border-gray-200 bg-gray-50 pl-11 pr-4 text-theme-sm text-gray-800 placeholder:text-gray-400 focus:border-brand-300 focus:bg-white focus:outline-none focus:ring-3 focus:ring-brand-500/10"
            />
          </div>
          <span className="rounded-full bg-gray-100 px-3 py-1 text-theme-xs font-medium text-gray-600">{listState.loading ? '–' : `${filtered.length} applications`}</span>
        </div>

        <div className="custom-scrollbar overflow-x-auto">
          <table className={TABLE}>
            <thead className={TABLE_HEAD}>
              <tr>
                <th className={TH}>App No.</th>
                <th className={TH}>Party Name</th>
                <th className={TH}>{isVendor ? 'Group' : 'Type'}</th>
                <th className={TH}>Category</th>
                <th className={TH}>{isVendor ? 'City' : 'Zone'}</th>
                <th className={TH}>Date</th>
                <th className={TH}>Status</th>
                <th className={TH}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {listState.loading && (
                <tr>
                  <td colSpan={8} className={TABLE_EMPTY}>Loading…</td>
                </tr>
              )}
              {!listState.loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className={TABLE_EMPTY}>{apps.length ? 'No application matches your search.' : (isVendor ? 'No vendor requisitions yet. Click "+ New Vendor" to start.' : 'No applications yet. Click "+ New Application" to get started.')}</td>
                </tr>
              )}
              {!listState.loading &&
                filtered.map((r) => {
                  const canEdit = canEditRecord(r);
                  return (
                    <tr key={r.id} className={`${TABLE_ROW} ${canEdit ? 'cursor-pointer' : ''}`} onClick={() => canEdit && openEdit(r.id)}>
                      <td className={`${TD} whitespace-nowrap font-mono text-theme-xs text-brand-600`}>{r.app_number || '—'}</td>
                      <td className={`${TD} font-medium text-gray-800`}>{r.party_name || '—'}</td>
                      <td className={TD}>{(isVendor ? r.vendor_group : r.party_type) || '—'}</td>
                      <td className={TD}>
                        <span className="block max-w-[160px] truncate" title={r.category || ''}>{r.category || '—'}</span>
                      </td>
                      <td className={TD}>{(isVendor ? r.billing_city : r.zone) || '—'}</td>
                      <td className={`${TD} whitespace-nowrap`}>{r.created_at ? new Date(r.created_at).toLocaleDateString('en-IN') : '—'}</td>
                      <td className={TD}>
                        <Pill status={r.status || 'Draft'} label={statusText(r.status, partyType)} />
                        {isVendor && r.vendor_code && <span className="mt-0.5 block font-mono text-[11px] text-gray-500">{r.vendor_code}</span>}
                      </td>
                      <td className={TD} onClick={(e) => e.stopPropagation()}>
                        <div className="flex gap-1.5">
                          {!isVendor && <Button variant="secondary" size="sm" title="Print/PDF" onClick={() => print(r.id)}>⎙</Button>}
                          {!isVendor && <Button variant="secondary" size="sm" title="Download Excel" className="!text-[10px] !font-semibold !text-success-600" onClick={() => excel(r.id)}>XLS</Button>}
                          {canEdit && <Button variant="secondary" size="sm" title="Edit" onClick={() => openEdit(r.id)}>✎</Button>}
                          {canDeleteRecord(r) && <Button variant="danger" size="sm" title="Delete" onClick={() => remove(r)}>✕</Button>}
                          {isSuperAdmin && <Button variant="secondary" size="sm" title="Activity history" onClick={() => showHistory(r)}>🕘</Button>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </div>

      <PrintPreview html={printHtml} frameRef={frameRef} onClose={() => setPrintHtml('')} />

      <Modal open={Boolean(history)} title={history?.title || ''} onClose={() => setHistory(null)}>
        {history?.loading && <p className="text-theme-xs text-gray-400">Loading…</p>}
        {history?.error && <p className="text-theme-xs text-error-600">Could not load history: {history.error}</p>}
        {history && !history.loading && !history.error && history.rows.length === 0 && <p className="text-theme-xs text-gray-400">No activity recorded for this record.</p>}
        {history?.rows.map((h, i) => (
          <div key={i} className="border-b border-gray-100 py-2 last:border-0">
            <p className="text-theme-xs font-semibold text-gray-800">
              {h.action}
              {(h.from_status || h.to_status) && ` · ${h.from_status || '—'} → ${h.to_status || '—'}`}
            </p>
            <p className="text-[11px] text-gray-400">
              {h.actor_name ? `${h.actor_name}${h.actor_userid ? ` (${h.actor_userid})` : ''}` : 'Unknown (direct database change)'} · {new Date(h.created_at).toLocaleString('en-IN')}
            </p>
            {h.changed_fields?.length > 0 && <p className="mt-0.5 text-[11px] text-gray-400">Fields: {h.changed_fields.join(', ')}</p>}
            {h.remarks && <p className="mt-0.5 text-[11px] text-gray-700">Remarks: {h.remarks}</p>}
          </div>
        ))}
      </Modal>

      {isSuperAdmin && (
        <ApproversModal
          open={showApprovers}
          appKey={isVendor ? 'vendor_requisition' : 'customer_requisition'}
          people={people}
          notify={notify}
          onClose={() => {
            setShowApprovers(false);
            refreshAccess().catch(() => {});
          }}
        />
      )}

      {toastStack}
    </ModulePage>
  );
}

// "Preview — Customer Requisition" with Print / Save PDF, as in the HTML.
function PrintPreview({ html, frameRef, onClose }) {
  return (
    <Modal
      open={Boolean(html)}
      size="2xl"
      title="📄 Preview — Customer Requisition"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>✕ Close</Button>
          <Button onClick={() => frameRef.current?.contentWindow?.print()}>🖨️ Print / Save PDF</Button>
        </>
      }
    >
      <iframe ref={frameRef} title="Print preview" srcDoc={html} className="h-[70vh] w-full rounded-lg border border-gray-200 bg-white" />
    </Modal>
  );
}
