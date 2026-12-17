import { useCallback, useEffect, useMemo, useState } from 'react';
import { KpiStrip } from '../../components/ModulePage/ModulePage.jsx';
import DataTable from '../../components/ModulePage/DataTable.jsx';
import Alert from '../../components/common/Alert.jsx';
import Button from '../../components/common/Button.jsx';
import Modal from '../../components/common/Modal.jsx';
import TextInput from '../../components/common/TextInput.jsx';
import { TextArea } from '../Expense/expenseUi.jsx';
import { visitingCardApi } from '../../api/visitingCardApi.js';
import { RequisitionDetails, VcStatusChip, fmtDate, fmtDateTime } from './visitingCardUi.jsx';
import { useLiveRefresh } from '../../lib/liveRefresh.js';

// One screen for both approvers. `mode` is 'manager' (approve or reject) or
// 'admin' (mark completed or reject). Pending items come first; History holds
// what this person already decided.
const COPY = {
  manager: {
    approve: 'Approve',
    approveDone: 'Requisition approved. It has gone to the admin.',
    rejectDone: 'Requisition rejected.',
  },
  admin: {
    approve: 'Dispatch',
    approveDone: 'Requisition dispatched.',
    rejectDone: 'Requisition rejected.',
  },
};

export default function ReviewPanel({ mode, onChanged }) {
  const copy = COPY[mode];
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [open, setOpen] = useState(null);
  const [remarks, setRemarks] = useState('');
  const [documentNumber, setDocumentNumber] = useState('');
  const [busy, setBusy] = useState(false);
  const [modalError, setModalError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      if (mode === 'manager') {
        const [inbox, history] = await Promise.all([visitingCardApi.managerInbox(), visitingCardApi.managerHistory()]);
        setRows([...inbox, ...history]);
      } else {
        setRows(await visitingCardApi.adminList(true));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    load();
  }, [load]);

  // A new requisition shows without a page refresh.
  useLiveRefresh('vc', load);

  const waiting = mode === 'manager' ? 'PENDING_MANAGER' : 'PENDING_ADMIN';
  const pending = rows.filter((r) => r.status === waiting);
  const decidedBy = (r) => (mode === 'manager' ? r.managerDecision : r.adminDecision);
  const tabs = ['Pending', 'History', ...(mode === 'admin' ? ['All'] : [])];
  const tabMatch = (row, tab) => (tab === 'Pending' ? row.status === waiting : tab === 'History' ? Boolean(decidedBy(row)) : true);

  const columns = useMemo(
    () => [
      { key: 'reqNo', label: 'Requisition No.' },
      {
        key: 'name',
        label: 'Employee',
        render: (r) => (
          <span>
            {r.name}
            {r.employeeId ? <span className="ml-1.5 text-gray-400">{r.employeeId}</span> : null}
          </span>
        ),
      },
      { key: 'designation', label: 'Designation' },
      { key: 'branch', label: 'Branch' },
      { key: 'date', label: 'Date', render: (r) => fmtDate(r.date) },
      { key: 'status', label: 'Status', render: (r) => <VcStatusChip status={r.status} /> },
    ],
    []
  );

  const close = () => {
    setOpen(null);
    setRemarks('');
    setDocumentNumber('');
    setModalError('');
  };

  async function decide(approve) {
    if (!approve && !remarks.trim()) {
      setModalError('Write the reason for rejecting.');
      return;
    }
    if (approve && mode === 'admin' && !documentNumber.trim()) {
      setModalError('Enter the document number to dispatch.');
      return;
    }
    setBusy(true);
    setModalError('');
    try {
      if (mode === 'manager') await visitingCardApi.decideManager(open.id, approve, remarks.trim());
      else await visitingCardApi.decideAdmin(open.id, approve, remarks.trim(), documentNumber.trim());
      setNotice(approve ? copy.approveDone : copy.rejectDone);
      close();
      await load();
      onChanged?.();
    } catch (err) {
      setModalError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const canDecide = open && open.status === waiting;

  return (
    <>
      {notice && <Alert variant="success">{notice}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}
      <KpiStrip
        items={[
          { label: 'Waiting for you', value: String(pending.length), icon: 'outstanding', tone: 'warning' },
          { label: 'Decided by you', value: String(rows.filter((r) => decidedBy(r)).length), icon: 'auditLogs', tone: 'success' },
        ]}
      />
      <DataTable
        rows={rows}
        tabs={tabs}
        tabMatch={tabMatch}
        searchPlaceholder="Search name, employee id or requisition no."
        searchFields={['reqNo', 'name', 'employeeId', 'branch']}
        columns={columns}
        onRowClick={setOpen}
        empty={{ icon: 'documents', title: loading ? 'Loading…' : 'Nothing here', hint: loading ? undefined : 'Requisitions that need you will show here.' }}
      />
      <Modal
        open={Boolean(open)}
        size="xl"
        title={open?.reqNo ?? ''}
        subtitle={open ? `${open.name} · raised ${fmtDateTime(open.createdAt)}` : ''}
        onClose={close}
        locked={busy}
        footer={
          canDecide ? (
            <>
              <Button variant="danger" onClick={() => decide(false)} disabled={busy}>
                Reject
              </Button>
              <Button onClick={() => decide(true)} isLoading={busy}>
                {copy.approve}
              </Button>
            </>
          ) : (
            <Button variant="secondary" onClick={close}>
              Close
            </Button>
          )
        }
      >
        {open && (
          <div className="flex flex-col gap-5">
            <RequisitionDetails row={open} showRequester />
            {canDecide && mode === 'admin' && (
              <TextInput
                id="vc-document-number"
                label="Document number (required to dispatch)"
                placeholder="Enter the document number"
                value={documentNumber}
                onChange={(e) => { setDocumentNumber(e.target.value); setModalError(''); }}
                maxLength={50}
              />
            )}
            {canDecide && (
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-gray-700">Remarks (required to reject)</span>
                <TextArea value={remarks} onChange={(e) => setRemarks(e.target.value)} maxLength={500} />
              </label>
            )}
            {modalError && <Alert variant="error">{modalError}</Alert>}
          </div>
        )}
      </Modal>
    </>
  );
}
