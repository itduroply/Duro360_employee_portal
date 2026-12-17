import { useCallback, useState } from 'react';
import ModulePage, { KpiStrip, StatusChip } from '../../components/ModulePage/ModulePage.jsx';
import EmptyState from '../../components/ModulePage/EmptyState.jsx';
import Alert from '../../components/common/Alert.jsx';
import Button from '../../components/common/Button.jsx';
import { expenseApi } from '../../api/expenseApi.js';
import { ADVANCE_ROUTE, money } from '../../utils/expensePolicy.js';
import { TABLE_WRAPPER, TABLE, TABLE_HEAD, TH, TABLE_ROW, TD, TD_PRIMARY } from '../../components/common/tableStyles.js';
import { BOX, Field, Input, TextArea, ApprovalTimeline, RouteSteps, Skeleton, fmtDate, useLoad } from './expenseUi.jsx';
import Modal from '../../components/common/Modal.jsx';

export default function AdvancesPage() {
  const fetchAdvances = useCallback(() => expenseApi.listAdvances(), []);
  const { data, loading, error: loadError, reload } = useLoad(fetchAdvances, true, { live: true });
  const advances = data ?? [];
  const [form, setForm] = useState({ amount: '', purpose: '' });
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [openId, setOpenId] = useState(null);
  const open = advances.find((a) => a.id === openId) ?? null;

  const issued = advances.reduce((s, a) => s + (a.issued || 0), 0);
  const adjusted = advances.reduce((s, a) => s + (a.adjusted || 0), 0);
  const waiting = advances.filter((a) => a.status === 'Requested' || a.status === 'Approved').length;

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!(Number(form.amount) > 0)) next.amount = 'Enter an amount above zero.';
    if (!form.purpose.trim()) next.purpose = 'Say what the advance is for. Link it to an event, meeting or trip.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      const adv = await expenseApi.requestAdvance(form);
      await reload();
      setForm({ amount: '', purpose: '' });
      setNotice(`Advance ${adv.number} requested for ${money(adv.amount)}. It is with ${adv.route?.[0] ?? 'the Reporting Manager'}.`);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const resubmit = async (adv) => {
    if (!(Number(form.amount) > 0) || !form.purpose.trim()) {
      setOpenId(null);
      setErrors({ amount: 'Enter the corrected amount and purpose, then press Resubmit again.' });
      return;
    }
    setSaving(true);
    try {
      await expenseApi.resubmitAdvance(adv.id, form);
      await reload();
      setForm({ amount: '', purpose: '' });
      setOpenId(null);
      setNotice(`Advance ${adv.number} sent again.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModulePage title="Advances" description="Request money before you spend it. The balance is adjusted when a claim is paid." live>
      {notice && <Alert variant="success">{notice}</Alert>}
      {(error || loadError) && <Alert variant="error">{error || loadError}</Alert>}
      <KpiStrip
        items={[
          { label: 'Balance (₹)', value: Math.round(issued - adjusted).toLocaleString('en-IN'), icon: 'payments', tone: 'brand' },
          { label: 'Issued (₹)', value: Math.round(issued).toLocaleString('en-IN'), icon: 'invoices', tone: 'success' },
          { label: 'Adjusted (₹)', value: Math.round(adjusted).toLocaleString('en-IN'), icon: 'transactions', tone: 'warning' },
          { label: 'In approval or to issue', value: String(waiting), icon: 'outstanding', tone: 'error' },
        ]}
      />

      <form onSubmit={submit} className={`${BOX} grid gap-4 sm:grid-cols-3`} noValidate>
        <Field label="Amount (₹)" error={errors.amount}>
          <Input type="number" min="0" inputMode="decimal" invalid={Boolean(errors.amount)} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
        </Field>
        <Field label="Purpose" error={errors.purpose} className="sm:col-span-2">
          <TextArea value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} placeholder="Event, meeting or trip the advance is for" />
        </Field>
        <div className="sm:col-span-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <RouteSteps route={ADVANCE_ROUTE} stage={-1} />
          <Button type="submit" isLoading={saving}>Request advance</Button>
        </div>
      </form>

      <div className={TABLE_WRAPPER}>
        {loading ? <Skeleton rows={3} /> : <>
          <ul className="divide-y divide-gray-100 md:hidden">
            {advances.length === 0 && <li><EmptyState icon="payments" title="No advances yet" hint="Use the form above to request one." /></li>}
            {advances.map((a) => (
              <li key={a.id} className="cursor-pointer px-4 py-3.5 active:bg-gray-50" onClick={() => setOpenId(a.id)}>
                <div className="flex items-start justify-between gap-3">
                  <div><p className="text-theme-sm font-semibold text-brand-600">{a.number}</p><p className="text-theme-xs text-gray-500">{fmtDate(a.requestedAt)}</p></div>
                  <p className="text-theme-sm font-semibold tabular-nums text-gray-800">{money(a.amount)}</p>
                </div>
                <p className="mt-1 truncate text-theme-sm text-gray-600">{a.purpose}</p>
                <div className="mt-2 flex items-center gap-2"><StatusChip status={a.status} />{a.adjusted > 0 && <span className="text-theme-xs text-gray-500">Adjusted {money(a.adjusted)}</span>}</div>
              </li>
            ))}
          </ul>
          <div className="custom-scrollbar hidden overflow-x-auto md:block">
          <table className={TABLE}>
            <thead className={TABLE_HEAD}>
              <tr>
                <th className={TH}>Advance No.</th><th className={TH}>Requested</th><th className={TH}>Purpose</th>
                <th className={`${TH} text-right`}>Amount</th><th className={`${TH} text-right`}>Adjusted</th><th className={TH}>Status</th><th className={TH}>Route</th>
              </tr>
            </thead>
            <tbody>
              {advances.length === 0 && (
                <tr><td colSpan={7} className="p-0"><EmptyState icon="payments" title="No advances yet" hint="Use the form above to request one." /></td></tr>
              )}
              {advances.map((a) => (
                <tr key={a.id} className={`${TABLE_ROW} cursor-pointer`} onClick={() => setOpenId(a.id)}>
                  <td className={`${TD} ${TD_PRIMARY} whitespace-nowrap text-brand-600`}>{a.number}</td>
                  <td className={`${TD} whitespace-nowrap`}>{fmtDate(a.requestedAt)}</td>
                  <td className={TD}><span className="block max-w-[260px] truncate" title={a.purpose}>{a.purpose}</span></td>
                  <td className={`${TD} whitespace-nowrap text-right font-semibold text-gray-800`}>{money(a.amount)}</td>
                  <td className={`${TD} whitespace-nowrap text-right`}>{money(a.adjusted)}</td>
                  <td className={TD}><StatusChip status={a.status} /></td>
                  <td className={TD}><RouteSteps route={a.route} stage={a.stage ?? 0} done={a.status === 'Issued'} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div></>}
      </div>

      <Modal
        open={Boolean(open)}
        title={open?.number || ''}
        subtitle={open ? `${money(open.amount)} · ${open.status}` : ''}
        onClose={() => setOpenId(null)}
        footer={open?.status === 'Returned' ? <div className="flex justify-end"><Button isLoading={saving} onClick={() => resubmit(open)}>Resubmit with the amount and purpose in the form</Button></div> : null}
      >
        {open && (
          <div className="flex flex-col gap-4">
            <p className="text-theme-sm text-gray-600">{open.purpose}</p>
            {open.status === 'Returned' && <Alert variant="warning">Returned. Close this window, fix the amount or purpose in the form, then open this advance again and resubmit.</Alert>}
            <ApprovalTimeline steps={open.steps} stage={open.stage} status={open.status} />
          </div>
        )}
      </Modal>
    </ModulePage>
  );
}
