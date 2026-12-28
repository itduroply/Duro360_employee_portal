// Where a requisition is in its approval flow: one circle per step, who acted and when,
// and who it waits with now. Reads record.status, record.trail and record.waiting_with
// (cvr_get).

const FLOWS = {
  Customer: [
    { label: 'Submitted', to: 'Submitted' },
    { label: 'MIS', to: 'MIS-L1 Approved' },
    { label: 'VP', to: 'VP Approved' },
    { label: 'Accounts', to: 'ACC-L1 Approved', layers: true },
    { label: 'EDP', to: 'Complete' },
  ],
  Vendor: [
    { label: 'Submitted', to: 'Submitted' },
    { label: 'Accounts', to: 'ACC-L1 Approved', layers: true },
    { label: 'EDP', to: 'Complete' },
  ],
};

// How many steps are done at each status.
const DONE = {
  Customer: { Submitted: 1, 'MIS-L1 Approved': 2, 'VP Approved': 3, 'ACC-L1 Approved': 4, Complete: 5 },
  Vendor: { Submitted: 1, 'ACC-L1 Approved': 2, Complete: 3 },
};
const LAYER = /^Accounts L(\d+) Approved$/;

function doneCount(status, type) {
  if (LAYER.test(status || '')) return type === 'Vendor' ? 1 : 3;
  return DONE[type][status] || 0;
}

const when = (t) =>
  t ? new Date(t).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';

export default function ApprovalStepper({ record }) {
  if (!record) return null;
  const type = record.party_type === 'Vendor' ? 'Vendor' : 'Customer';
  const steps = FLOWS[type];
  const status = record.status || 'Draft';
  const trail = Array.isArray(record.trail) ? record.trail : [];
  const waiting = Array.isArray(record.waiting_with) ? record.waiting_with : [];

  // Only the latest round counts: everything after the last Submit.
  let start = -1;
  trail.forEach((t, i) => { if (t.to === 'Submitted') start = i; });
  const round = start >= 0 ? trail.slice(start) : [];
  const lastOf = (to) => [...round].reverse().find((t) => t.to === to);

  const done = doneCount(status, type);
  const complete = status === 'Complete';
  const isDraft = done === 0;

  // Sent back to Draft: the last change in the trail is a disapproval.
  const last = trail[trail.length - 1];
  const returned = isDraft && last && last.action === 'Disapproved' ? last : null;
  const returnedAt = returned ? steps[doneCount(returned.from, type)]?.label : '';

  const layerDone = LAYER.exec(status)?.[1];
  const layerRows = round.filter((t) => LAYER.test(t.to || ''));

  return (
    <div className="rounded-2xl border border-gray-200 bg-white px-4 py-4 shadow-theme-xs sm:px-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[13.5px] font-semibold text-gray-800">Approval progress</h3>
        <span
          className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${
            complete ? 'bg-success-50 text-success-700' : returned ? 'bg-error-50 text-error-700' : isDraft ? 'bg-gray-100 text-gray-600' : 'bg-warning-50 text-warning-700'
          }`}
        >
          {complete ? 'Complete' : returned ? 'Returned to Draft' : isDraft ? 'Not submitted yet' : `Waiting at ${steps[done]?.label}`}
        </span>
      </div>

      <ol className="flex items-start overflow-x-auto pb-1">
        {steps.map((s, i) => {
          const isDone = i < done;
          const isNow = !isDraft && !complete && i === done;
          const row = isDone ? lastOf(s.to) : null;
          return (
            <li key={s.label} className="flex min-w-[120px] flex-1 items-start">
              <div className="flex flex-1 flex-col items-center text-center">
                <div className="flex w-full items-center">
                  <span className={`h-0.5 flex-1 ${i === 0 ? 'invisible' : i <= done ? 'bg-success-400' : 'bg-gray-200'}`} />
                  <span
                    className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold ${
                      isDone
                        ? 'bg-success-500 text-white'
                        : isNow
                          ? 'bg-brand-500 text-white ring-4 ring-brand-100'
                          : 'border-2 border-gray-200 bg-white text-gray-400'
                    }`}
                  >
                    {isDone ? '✓' : i + 1}
                    {isNow && <span className="absolute inset-0 animate-ping rounded-full bg-brand-400 opacity-30" aria-hidden="true" />}
                  </span>
                  <span className={`h-0.5 flex-1 ${i === steps.length - 1 ? 'invisible' : i < done ? 'bg-success-400' : 'bg-gray-200'}`} />
                </div>
                <p className={`mt-2 text-[12.5px] font-semibold ${isDone ? 'text-success-700' : isNow ? 'text-brand-600' : 'text-gray-400'}`}>{s.label}</p>
                <div className="mt-0.5 px-1 text-[11.5px] leading-4 text-gray-500">
                  {isDone && (
                    <>
                      <p className="font-medium text-gray-700">{row?.by || '—'}</p>
                      {row?.at && <p>{when(row.at)}</p>}
                      {s.layers && layerRows.length > 0 && <p className="text-gray-400">{layerRows.length + 1} Accounts levels</p>}
                    </>
                  )}
                  {isNow && (
                    <>
                      <p className="font-medium text-brand-600">Pending</p>
                      {s.layers && layerDone && <p>Level {layerDone} done</p>}
                      {waiting.length > 0 && <p className="text-gray-600" title={waiting.join(', ')}>{waiting.length > 2 ? `${waiting.slice(0, 2).join(', ')} +${waiting.length - 2}` : waiting.join(', ')}</p>}
                    </>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      {returned && (
        <div className="mt-3 rounded-xl border border-error-200 bg-error-25 px-3 py-2 text-[12.5px] text-error-700">
          Returned{returnedAt ? ` at ${returnedAt}` : ''} by <b>{returned.by || '—'}</b> on {when(returned.at)}
          {returned.remark ? <> — “{returned.remark}”</> : null}. Edit and submit again.
        </div>
      )}
    </div>
  );
}
