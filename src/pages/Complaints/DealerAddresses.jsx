// A dealer's addresses, read-only. The rows come from dealer_addresses, whose `raw`
// holds the whole source row. A dealer has one source row per address, and many of
// them repeat the same bill-to or ship-to, so each distinct address is shown once.
// Only address fields are used. Credit, balance, PAN, GST and the rest of the source
// row stay in the database and are not shown on the complaint screens.

const clean = (v) => (v === null || v === undefined || typeof v === 'object' ? '' : String(v).trim());

const FIELDS = [
  ['address', 'Address Name'],
  ['building', 'Building / Door'],
  ['street', 'Street'],
  ['city', 'City'],
  ['state', 'State'],
  ['zipcode', 'PIN Code'],
];

// One bill-to or ship-to address as [label, value] pairs, without empty fields.
function addressFields(raw, side) {
  return FIELDS.map(([key, label]) => [label, clean(raw?.[`${side}_to_${key}`])]).filter(([, value]) => value);
}

// { bill: [fields, ...], ship: [] } with repeats removed, in source order.
// Only the billing address is shown; the shipping side is left empty on purpose.
export function addressGroups(rows) {
  const out = { bill: [], ship: [] };
  const seen = { bill: new Set(), ship: new Set() };
  (rows ?? []).forEach((r) => {
    ['bill'].forEach((side) => {
      const fields = addressFields(r.raw, side);
      const key = fields.map(([, v]) => v).join('|').toLowerCase();
      if (fields.length === 0 || seen[side].has(key)) return;
      seen[side].add(key);
      out[side].push(fields);
    });
  });
  return out;
}

// The same, for the PDF: [label, text] pairs, one line per field inside each address.
export function addressesForPrint(rows) {
  const { bill, ship } = addressGroups(rows);
  const text = (fields) => fields.map(([label, value]) => `${label}: ${value}`).join('\n');
  return [
    ...bill.map((f, i) => [`Bill To${bill.length > 1 ? ` ${i + 1}` : ''}`, text(f)]),
    ...ship.map((f, i) => [`Ship To${ship.length > 1 ? ` ${i + 1}` : ''}`, text(f)]),
  ];
}

const STYLE = {
  bill: { chip: 'bg-brand-50 text-brand-700 ring-brand-200', name: 'Bill To', group: 'Billing' },
  ship: { chip: 'bg-success-50 text-success-700 ring-success-200', name: 'Ship To', group: 'Shipping' },
};

const PIN_ICON = (
  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" />
    <circle cx="12" cy="9.5" r="2.5" />
  </svg>
);

const TH = 'px-4 py-2 text-left text-[11px] font-semibold uppercase tracking-wider text-gray-500';
const TD = 'px-4 py-3 align-top text-theme-sm';

// One address as a table row: type, address (name, then building and street),
// city, state and PIN code. On a phone the same row stacks as a card.
function Row({ side, fields, index }) {
  const s = STYLE[side];
  const get = (label) => fields.find(([l]) => l === label)?.[1] || '';
  const line = [get('Building / Door'), get('Street')].filter(Boolean).join(', ');
  return (
    <tr className={`block border-t border-gray-100 first:border-t-0 sm:table-row ${index % 2 ? 'sm:bg-gray-50/60' : ''}`}>
      <td className={`${TD} block pb-0 sm:table-cell sm:pb-3`}>
        <span className={`inline-block whitespace-nowrap rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ring-1 ring-inset ${s.chip}`}>{s.name}</span>
      </td>
      <td className={`${TD} block sm:table-cell`}>
        <p className="break-words font-semibold text-gray-800">{get('Address Name') || '—'}</p>
        {line && <p className="mt-0.5 break-words text-gray-500">{line}</p>}
      </td>
      {[['City', get('City')], ['State', get('State')], ['PIN Code', get('PIN Code')]].map(([label, value]) => (
        <td key={label} className={`${TD} flex gap-2 py-1 sm:table-cell sm:py-3 ${label === 'PIN Code' ? 'pb-3 sm:font-mono' : ''}`}>
          <span className="w-20 shrink-0 text-theme-xs text-gray-500 sm:hidden">{label}</span>
          <span className="font-medium text-gray-800">{value || '—'}</span>
        </td>
      ))}
    </tr>
  );
}

export default function DealerAddresses({ rows, loading = false }) {
  const { bill, ship } = loading ? { bill: [], ship: [] } : addressGroups(rows);
  const groups = [['bill', bill], ['ship', ship]].filter(([, list]) => list.length > 0);
  let n = 0;
  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-theme-xs">
      <div className="flex flex-wrap items-center gap-2.5 border-b border-gray-200 bg-gray-50 px-4 py-2.5">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-500">{PIN_ICON}</span>
        <p className="text-theme-sm font-semibold text-gray-800">Dealer Address</p>
        {groups.map(([side, list]) => (
          <span key={side} className={`rounded-full px-2.5 py-0.5 text-theme-xs font-medium ring-1 ring-inset ${STYLE[side].chip}`}>
            {list.length} {STYLE[side].group} {list.length > 1 ? 'Addresses' : 'Address'}
          </span>
        ))}
      </div>
      {loading ? (
        <p className="px-4 py-3 text-theme-sm text-gray-500">Loading addresses…</p>
      ) : groups.length === 0 ? (
        <p className="px-4 py-3 text-theme-sm text-gray-500">No address on file for this dealer.</p>
      ) : (
        <table className="block w-full sm:table">
          <thead className="hidden border-b border-gray-200 sm:table-header-group">
            <tr>
              <th className={`${TH} w-24`}>Type</th>
              <th className={TH}>Address</th>
              <th className={`${TH} w-[16%]`}>City</th>
              <th className={`${TH} w-[12%]`}>State</th>
              <th className={`${TH} w-[12%]`}>PIN Code</th>
            </tr>
          </thead>
          <tbody className="block sm:table-row-group">
            {groups.flatMap(([side, list]) =>
              list.map((fields) => <Row key={`${side}-${fields.map(([, v]) => v).join('|')}`} side={side} fields={fields} index={n++} />),
            )}
          </tbody>
        </table>
      )}
    </div>
  );
}
