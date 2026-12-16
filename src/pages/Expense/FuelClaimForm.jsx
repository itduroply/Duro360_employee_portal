import Button from '../../components/common/Button.jsx';
import Select from '../../components/common/Select.jsx';
import { DAY_STATUSES, FUEL, fuelTotals, isSalesDept, money, petrolRateFor, todayIso } from '../../utils/expensePolicy.js';
import { Field, Input } from './expenseUi.jsx';

// Local Conveyance > Monthly fuel (petrol proforma, policy 7.9). The employee picks the month,
// marks each day (worked, leave, tour, holiday), and enters km and litres from the slip.
// The price per litre is fixed by HR (Policy and setup > Petrol rates) and cannot be typed.

const lastDayOf = (ym) => new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate();
const monthEnd = (ym) => {
  const today = todayIso();
  const end = `${ym}-${String(lastDayOf(ym)).padStart(2, '0')}`;
  return end > today ? today : end;
};
export const monthTitle = (ym) => (ym ? new Date(`${ym}-01T00:00:00Z`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }) : '');
const dayName = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'UTC' });
const dayLabel = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: 'UTC' });

// What the reviewers see of the employee at the time of the claim.
const contextOf = (profile) => ({ department: profile.department, designation: profile.designation, vehicle: profile.vehicle });

export function emptyFuel(profile, rates) {
  const month = todayIso().slice(0, 7);
  return {
    card: 'local',
    kind: 'fuel',
    month,
    purpose: `Monthly fuel, ${monthTitle(month)}`,
    claimDate: monthEnd(month),
    vehicleType: profile.vehicle?.type || '2W',
    days: [],
    lines: [],
    petrolRate: petrolRateFor(rates, profile),
    fuelContext: contextOf(profile),
  };
}

// A saved fuel draft keeps its grid and maintenance lines; the rate and profile facts are read again.
export function reopenFuel(draft, profile, rates) {
  return {
    ...draft,
    lines: (draft.lines || []).filter((l) => l.type === 'maintenance'),
    days: draft.days || [],
    petrolRate: petrolRateFor(rates, profile),
    fuelContext: contextOf(profile),
  };
}

const ICONS = {
  month: <path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4" />,
  fuel: <path d="M5 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h14M15 9h2a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0V8l-3-3M8 8h4" />,
  repair: <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z" />,
};

const LOCK = (
  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </svg>
);

const fileInput = 'block w-full text-theme-xs text-gray-600 file:mr-2 file:rounded-lg file:border-0 file:bg-brand-50 file:px-2.5 file:py-1.5 file:text-theme-xs file:font-medium file:text-brand-600';

export function FuelSections({ claim, set, profile, Section, next }) {
  const t = fuelTotals(claim);
  const rate = claim.petrolRate;
  const vehicle = profile.vehicle;
  const maxMonth = todayIso().slice(0, 7);
  const days = claim.days || [];
  const perDay = claim.vehicleType === '4W' ? FUEL.litresPerDay4W : FUEL.litresPerDay2W;
  const cap = claim.vehicleType === '4W' ? FUEL.maintenanceCap4W : FUEL.maintenanceCap2W;
  const maintenance = claim.lines || [];

  const setMonth = (ym) => set({ month: ym, purpose: `Monthly fuel, ${monthTitle(ym)}`, claimDate: ym ? monthEnd(ym) : '', days: [] });

  // Every day of the month up to today, Monday to Saturday, as Worked. Days already filled stay.
  const fillDays = () => {
    if (!claim.month) return;
    const today = todayIso();
    const have = Object.fromEntries(days.map((d) => [d.date, d]));
    const out = [];
    for (let i = 1; i <= lastDayOf(claim.month); i += 1) {
      const date = `${claim.month}-${String(i).padStart(2, '0')}`;
      if (date > today) break;
      if (new Date(`${date}T00:00:00Z`).getUTCDay() === 0 && !have[date]) continue;
      out.push(have[date] ?? { date, status: 'worked', km: '', litres: '', billName: '' });
    }
    set({ days: out });
  };
  const setDay = (date, patch) => set({ days: days.map((d) => (d.date === date ? { ...d, ...patch } : d)) });
  const setLine = (i, patch) => set({ lines: maintenance.map((l, j) => (j === i ? { ...l, ...patch } : l)) });

  return (
    <>
      <Section step={next()} icon={ICONS.month} title="Month and vehicle" hint="Policy 7.9: monthly fuel for the sales team" done={Boolean(claim.month && vehicle?.type)}>
        <div className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Claim month">
              <Input type="month" max={maxMonth} value={claim.month || ''} onChange={(e) => setMonth(e.target.value)} />
            </Field>
            <Field label="Vehicle" hint={vehicle?.type ? `On your profile: ${vehicle.type === '4W' ? 'four' : 'two'}-wheeler` : undefined}>
              <Select value={claim.vehicleType} onChange={(e) => set({ vehicleType: e.target.value })}>
                <option value="2W">Two-wheeler</option>
                <option value="4W">Four-wheeler</option>
              </Select>
            </Field>
            <Field label="Registration number">
              <Input readOnly value={vehicle?.regNo || (vehicle ? 'Not entered' : 'No vehicle on profile')} className="bg-gray-50" />
            </Field>
            <Field label="Petrol rate (fixed by HR)">
              <div className="flex h-11 items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 px-4 text-theme-sm font-semibold text-gray-700">
                {LOCK}{rate ? `Rs ${Number(rate.rate).toFixed(2)} a litre` : 'No rate set'}
              </div>
            </Field>
          </div>
          {rate ? (
            <p className="rounded-xl bg-blue-light-50 px-4 py-3 text-theme-sm text-gray-700">
              <span className="font-semibold">{rate.label}</span>{rate.date ? `, as on ${new Date(rate.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}` : ''}. Enter the litres from your slip. The amount is worked out for you.
            </p>
          ) : (
            <p className="rounded-xl bg-warning-50 px-4 py-3 text-theme-sm text-warning-700">
              <span className="font-semibold">No petrol rate is set for your place.</span> Ask HR to add the rate for your state in Policy and setup. Until then the fuel amount cannot be worked out.
            </p>
          )}
          {!vehicle?.type && (
            <p className="rounded-xl bg-warning-50 px-4 py-3 text-theme-sm text-warning-700">
              <span className="font-semibold">No vehicle is on your profile.</span> Ask HR to add your vehicle, driving licence and (for a four-wheeler) ownership proof in Policy and setup.
            </p>
          )}
          {!isSalesDept(profile.department) && (
            <p className="rounded-xl bg-gray-50 px-4 py-3 text-theme-sm text-gray-600">
              The monthly fuel scheme is for the sales team. Your department is {profile.department || 'not in the HR file'}, so this claim will be an Exception. Outside sales, claim actual petrol with bills under Daily local travel.
            </p>
          )}
        </div>
      </Section>

      <Section
        step={next()}
        icon={ICONS.fuel}
        title="Fuel by day"
        hint={days.length ? `${t.workingDays} working days · up to ${perDay} L a day` : 'Fill the working days first'}
        done={t.litres > 0}
        action={<Button size="sm" variant="secondary" disabled={!claim.month} onClick={fillDays}>Fill working days (Mon–Sat)</Button>}
      >
        {days.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-200 px-4 py-8 text-center text-theme-sm text-gray-500">
            Choose the month, then press <span className="font-semibold text-gray-700">Fill working days</span>. Mark leave and tour days: fuel cannot be claimed on those days.
          </div>
        ) : (
          <div className="custom-scrollbar max-h-[460px] overflow-auto rounded-xl border border-gray-200">
            <table className="w-full min-w-[760px] text-theme-sm">
              <thead className="sticky top-0 z-10 bg-gray-50 text-left text-theme-xs uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Day</th>
                  <th className="px-3 py-2.5 w-24">Km</th>
                  <th className="px-3 py-2.5 w-24">Litres</th>
                  <th className="px-3 py-2.5 text-right">Rate</th>
                  <th className="px-3 py-2.5 text-right">Amount</th>
                  <th className="px-3 py-2.5">Petrol slip</th>
                </tr>
              </thead>
              <tbody>
                {days.map((d) => {
                  const work = d.status === 'worked' || d.status === 'holiday';
                  const litres = Number(d.litres) || 0;
                  const amount = rate && work ? Math.round(litres * Number(rate.rate)) : 0;
                  return (
                    <tr key={d.date} className={`border-t border-gray-100 ${work ? '' : 'bg-gray-50/70'}`}>
                      <td className="whitespace-nowrap px-3 py-2 font-medium text-gray-800">{dayLabel(d.date)} <span className="text-theme-xs font-normal text-gray-400">{dayName(d.date)}</span></td>
                      <td className="px-3 py-2">
                        <select value={d.status} onChange={(e) => setDay(d.date, { status: e.target.value })}
                          className="h-9 w-full min-w-[130px] rounded-lg border border-gray-300 bg-white px-2 text-theme-sm focus:border-brand-300 focus:outline-none">
                          {DAY_STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                        </select>
                      </td>
                      <td className="px-3 py-2">
                        <input type="number" min="0" value={d.km} disabled={!work} onChange={(e) => setDay(d.date, { km: e.target.value })}
                          className="h-9 w-full rounded-lg border border-gray-300 px-2 text-theme-sm tabular-nums focus:border-brand-300 focus:outline-none disabled:bg-gray-100" />
                      </td>
                      <td className="px-3 py-2">
                        <input type="number" min="0" step="0.1" value={d.litres} onChange={(e) => setDay(d.date, { litres: e.target.value })}
                          className={`h-9 w-full rounded-lg border px-2 text-theme-sm tabular-nums focus:outline-none ${!work && litres > 0 ? 'border-error-400 bg-error-25' : 'border-gray-300 focus:border-brand-300'}`} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right text-theme-xs text-gray-500 tabular-nums">{rate ? Number(rate.rate).toFixed(2) : '–'}</td>
                      <td className="whitespace-nowrap px-3 py-2 text-right font-medium tabular-nums text-gray-800">{money(amount)}</td>
                      <td className="px-3 py-2">
                        {litres > 0 && work ? (
                          <div className="flex min-w-[170px] items-center gap-2">
                            <input type="file" accept="image/*,application/pdf" className={fileInput} onChange={(e) => setDay(d.date, { billName: e.target.files?.[0]?.name || '' })} />
                            {d.billName && <span className="shrink-0 rounded-full bg-success-50 px-2 py-0.5 text-theme-xs font-medium text-success-700" title={d.billName}>Attached</span>}
                          </div>
                        ) : <span className="text-theme-xs text-gray-400">—</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="sticky bottom-0 bg-gray-50 font-semibold text-gray-800">
                <tr className="border-t border-gray-200">
                  <td className="px-3 py-2.5" colSpan={3}>Total · {t.workingDays} working days · up to {(t.workingDays * perDay).toFixed(1)} L</td>
                  <td className="px-3 py-2.5 tabular-nums">{t.litres.toFixed(1)} L</td>
                  <td />
                  <td className="px-3 py-2.5 text-right tabular-nums text-brand-600">{money(t.fuelAmount)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
        {t.extraAmount > 0 && (
          <p className="mt-3 rounded-xl bg-blue-light-50 px-4 py-3 text-theme-sm text-gray-700">
            <span className="font-semibold">Extra km allowance: {money(t.extraAmount)}.</span> {t.extraKm} km above {FUEL.beyondKmPerDay2W} km a day, at Rs {FUEL.ratePerKmBeyond2W} a km. It is added to the claim for you.
          </p>
        )}
      </Section>

      <Section
        step={next()}
        icon={ICONS.repair}
        title="Vehicle maintenance (monthly)"
        hint={`Up to ${money(cap)} a month against bills`}
        done={maintenance.length > 0}
        action={<Button size="sm" onClick={() => set({ lines: [...maintenance, { type: 'maintenance', date: '', amount: '', particulars: '', billName: '' }] })}>+ Add bill</Button>}
      >
        {maintenance.length === 0 ? (
          <p className="rounded-xl border border-dashed border-gray-200 px-4 py-6 text-center text-theme-sm text-gray-500">No maintenance bill this month. Use Add bill for a garage or repair bill.</p>
        ) : (
          <div className="flex flex-col gap-3">
            {maintenance.map((l, i) => (
              <div key={i} className="rounded-2xl border border-gray-200 bg-gray-50/60 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-theme-sm font-semibold text-gray-800">Bill {i + 1}</span>
                  <button type="button" onClick={() => set({ lines: maintenance.filter((_, j) => j !== i) })} className="text-theme-xs font-medium text-error-600 hover:underline">Remove</button>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <Field label="Date">
                    <Input type="date" min={claim.month ? `${claim.month}-01` : undefined} max={claim.month ? monthEnd(claim.month) : todayIso()} value={l.date} onChange={(e) => setLine(i, { date: e.target.value })} />
                  </Field>
                  <Field label="Amount (₹)">
                    <Input type="number" min="0" value={l.amount} onChange={(e) => setLine(i, { amount: e.target.value })} />
                  </Field>
                  <Field label="Particulars">
                    <Input value={l.particulars} onChange={(e) => setLine(i, { particulars: e.target.value })} placeholder="Service, tyre, battery…" />
                  </Field>
                  <Field label="Garage or repair bill — required" hint={l.billName || undefined}>
                    <input type="file" accept="image/*,application/pdf" onChange={(e) => setLine(i, { billName: e.target.files?.[0]?.name || '' })}
                      className="block w-full text-theme-sm text-gray-600 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-theme-sm file:font-medium file:text-brand-600" />
                  </Field>
                </div>
              </div>
            ))}
            <p className="text-theme-xs text-gray-500">Maintenance this month: <span className="font-semibold text-gray-700">{money(t.maintenanceAmount)}</span> of {money(cap)}.</p>
          </div>
        )}
      </Section>
    </>
  );
}
