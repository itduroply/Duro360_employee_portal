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
  bill: { chip: 'bg-brand-50 text-brand-700', bar: 'border-l-brand-500', name: 'Bill To' },
  ship: { chip: 'bg-success-50 text-success-700', bar: 'border-l-success-500', name: 'Ship To' },
};

function Card({ side, fields, index, total }) {
  const s = STYLE[side];
  return (
    <div className={`overflow-hidden rounded-xl border border-gray-200 border-l-4 ${s.bar} bg-white shadow-theme-xs`}>
      <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2">
        <span className={`rounded-md px-2 py-0.5 text-theme-xs font-semibold uppercase tracking-wide ${s.chip}`}>{s.name}</span>
        {total > 1 && <span className="text-theme-xs text-gray-400">Address {index + 1} of {total}</span>}
      </div>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 px-4 py-3 sm:grid-cols-3 lg:grid-flow-col lg:auto-cols-fr lg:grid-cols-none">
        {fields.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">{label}</dt>
            <dd className="mt-0.5 break-words text-theme-sm font-medium text-gray-800">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function Group({ side, list }) {
  if (list.length === 0) return null;
  return (
    <div>
      <p className="mb-2 text-theme-xs font-semibold uppercase tracking-wider text-gray-500">
        {side === 'bill' ? 'Billing address' : 'Shipping addresses'}
        <span className="ml-2 font-normal normal-case tracking-normal text-gray-400">{list.length} {list.length > 1 ? 'addresses' : 'address'}</span>
      </p>
      <div className="flex flex-col gap-3">
        {list.map((fields, i) => (
          <Card key={fields.map(([, v]) => v).join('|')} side={side} fields={fields} index={i} total={list.length} />
        ))}
      </div>
    </div>
  );
}

export default function DealerAddresses({ rows, loading = false }) {
  if (loading) return <p className="text-theme-sm text-gray-500">Loading addresses…</p>;
  const { bill, ship } = addressGroups(rows);
  if (bill.length === 0 && ship.length === 0) return <p className="text-theme-sm text-gray-500">No address on file for this dealer.</p>;
  return (
    <div className="flex flex-col gap-5">
      <Group side="bill" list={bill} />
      <Group side="ship" list={ship} />
    </div>
  );
}
