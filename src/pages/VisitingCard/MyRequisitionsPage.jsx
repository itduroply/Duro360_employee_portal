import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import ModulePage, { KpiStrip } from '../../components/ModulePage/ModulePage.jsx';
import DataTable from '../../components/ModulePage/DataTable.jsx';
import Alert from '../../components/common/Alert.jsx';
import Button from '../../components/common/Button.jsx';
import Modal from '../../components/common/Modal.jsx';
import { visitingCardApi } from '../../api/visitingCardApi.js';
import { RequisitionDetails, VcStatusChip, fmtDate } from './visitingCardUi.jsx';
import { useLiveRefresh } from '../../lib/liveRefresh.js';

const TABS = ['All', 'Pending', 'Completed', 'Rejected'];
const TAB_MATCH = (row, tab) =>
  tab === 'All'
    ? true
    : tab === 'Pending'
      ? row.status === 'PENDING_MANAGER' || row.status === 'PENDING_ADMIN'
      : tab === 'Completed'
        ? row.status === 'COMPLETED'
        : row.status === 'REJECTED';

export default function MyRequisitionsPage() {
  const location = useLocation();
  const basePath = location.pathname.startsWith('/superadmin') ? '/superadmin' : '/admin';
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(null);

  // `quiet` is a live reload: it keeps the list on screen if it fails.
  const load = useCallback((quiet = false) => {
    visitingCardApi
      .mine()
      .then((list) => {
        setRows(list);
        setError('');
      })
      .catch((err) => { if (!quiet) setError(err.message); })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // A decision on a requisition shows without a page refresh.
  useLiveRefresh('vc', () => load(true));

  const count = (tab) => rows.filter((r) => TAB_MATCH(r, tab)).length;
  const columns = useMemo(
    () => [
      { key: 'reqNo', label: 'Requisition No.' },
      { key: 'date', label: 'Date', render: (r) => fmtDate(r.date) },
      { key: 'designation', label: 'Designation' },
      { key: 'branch', label: 'Branch' },
      { key: 'managerName', label: 'Reporting Manager', render: (r) => r.managerName || '—' },
      { key: 'status', label: 'Status', render: (r) => <VcStatusChip status={r.status} /> },
    ],
    []
  );

  return (
    <ModulePage title="Requisition History" live>
      {error && <Alert variant="error">{error}</Alert>}
      <KpiStrip
        items={[
          { label: 'Total', value: String(rows.length), icon: 'documents', tone: 'brand' },
          { label: 'Pending', value: String(count('Pending')), icon: 'outstanding', tone: 'warning' },
          { label: 'Completed', value: String(count('Completed')), icon: 'auditLogs', tone: 'success' },
          { label: 'Rejected', value: String(count('Rejected')), icon: 'complaints', tone: 'error' },
        ]}
      />
      <DataTable
        rows={rows}
        tabs={TABS}
        tabMatch={TAB_MATCH}
        searchPlaceholder="Search requisition no. or branch"
        searchFields={['reqNo', 'branch', 'designation']}
        columns={columns}
        onRowClick={setOpen}
        empty={{
          icon: 'documents',
          title: loading ? 'Loading…' : 'No requisitions yet',
          hint: loading ? undefined : 'Raise one from New Requisition.',
          action: loading ? undefined : (
            <Link to={`${basePath}/visiting-card/new`}>
              <Button size="sm">New requisition</Button>
            </Link>
          ),
        }}
      />
      <Modal open={Boolean(open)} size="xl" title={open?.reqNo ?? ''} subtitle="Visiting card requisition" onClose={() => setOpen(null)}>
        {open && <RequisitionDetails row={open} />}
      </Modal>
    </ModulePage>
  );
}
