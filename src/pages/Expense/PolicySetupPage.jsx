import { useCallback, useMemo, useState } from 'react';
import ModulePage from '../../components/ModulePage/ModulePage.jsx';
import Panel from '../../components/ModulePage/Panel.jsx';
import Alert from '../../components/common/Alert.jsx';
import Button from '../../components/common/Button.jsx';
import { TABLE, TABLE_HEAD, TH, TABLE_ROW, TD, TD_PRIMARY, CHIP_ACTIVE, CHIP_LIGHT, CHIP_NEUTRAL } from '../../components/common/tableStyles.js';
import { expenseApi } from '../../api/expenseApi.js';
import { isSalesDept, petrolRateFor, policyParams, stateOfBranch, todayIso } from '../../utils/expensePolicy.js';
import { Field, Input, Pills, Skeleton, fmtDate, fmtDateTime, useLoad } from './expenseUi.jsx';

// Expense > Policy and Setup, for the HR team, the HR Head and the Super Admin.
// Policy parameters are saved as a new version each time; claims use the latest version.
// Petrol rates: the price per litre for the monthly fuel claim.

const TABS = [
  { key: 'policy', label: 'Policy parameters' },
  { key: 'petrol', label: 'Petrol rates' },
];

export default function PolicySetupPage() {
  const [tab, setTab] = useState('policy');
  const load = useCallback(() => expenseApi.getProfile(), []);
  const { data: profile, loading, error } = useLoad(load);
  const allowed = Boolean(profile?.policyAdmin || profile?.roles?.includes('HR') || profile?.roles?.includes('HR_HEAD'));

  return (
    <ModulePage title="Policy and Setup" description="Policy values and petrol rates." live>
      {error && <Alert variant="error">{error}</Alert>}
      {loading && <div className="rounded-2xl border border-gray-200 bg-white"><Skeleton rows={5} /></div>}
      {profile && !allowed && <Alert variant="warning">Policy and Setup is for the HR team, the HR Head and the Super Admin. Ask the Super Admin to add you to a team in Approval Teams.</Alert>}
      {profile && allowed && (
        <>
          <Pills tabs={TABS} value={tab} onChange={setTab} />
          {tab === 'policy' && <PolicyTab />}
          {tab === 'petrol' && <PetrolTab />}
        </>
      )}
    </ModulePage>
  );
}

// ---------------------------------------------------------------------------------------------
// Policy parameters
// ---------------------------------------------------------------------------------------------
const GROUPS = [
  ['limits', 'Limits and windows', {
    variancePct: 'Variance up to (%)',
    maxStayDays: 'Allowances apply up to (days at one place)',
    submitWindowHours: 'Submission window (hours)',
    sameDayHours: 'Same-day DA above (hours)',
  }],
  ['fuel', 'Fuel and vehicle (policy 7.9)', {
    litresPerDay2W: 'Two-wheeler litres per working day',
    litresPerDay4W: 'Four-wheeler litres per working day',
    nsmExceptionLitres4W: 'Four-wheeler at M3 with NSM approval (litres a day)',
    beyondKmPerDay2W: 'Two-wheeler km a day before the extra rate',
    ratePerKmBeyond2W: 'Extra rate per km (Rs)',
    maintenanceCap2W: 'Maintenance cap a month, 2W (Rs)',
    maintenanceCap4W: 'Maintenance cap a month, 4W (Rs)',
  }],
];
const GRADE_ROWS = [['M8'], ['M7'], ['M6'], ['M5'], ['M4'], ['M3'], ['M2'], ['M1', 'M0']];
const rowLabel = (g) => (g.length > 1 ? 'M1 and M0' : g[0]);
const CITY_CATS = ['A', 'B', 'C', 'D'];
const clone = (o) => JSON.parse(JSON.stringify(o));
const num = (v) => (v === '' || v == null ? '' : Number(v));

function NumberCell({ value, onChange }) {
  return (
    <input type="number" min="0" step="any" value={value ?? ''} onChange={(e) => onChange(num(e.target.value))}
      className="h-9 w-24 rounded-lg border border-gray-300 bg-white px-2 text-right text-theme-sm tabular-nums focus:border-brand-300 focus:outline-none focus:ring-3 focus:ring-brand-500/10" />
  );
}

function PolicyTab() {
  const load = useCallback(() => expenseApi.policyVersions(), []);
  const { data: versions, loading, error, reload } = useLoad(load);
  const current = versions?.[0];
  const base = useMemo(() => (current ? { ...policyParams(), ...clone(current.params) } : policyParams()), [current]);
  const [draft, setDraft] = useState(null);
  const [effective, setEffective] = useState(todayIso());
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ kind: '', text: '' });
  const p = draft ?? base;
  const changed = draft && JSON.stringify(draft) !== JSON.stringify(base);

  const edit = (fn) => setDraft((d) => { const next = clone(d ?? base); fn(next); return next; });
  const setGrade = (key, grades, cat, value) => edit((n) => grades.forEach((g) => { if (cat) n[key][g][cat] = value; else n[key][g] = value; }));

  const save = async () => {
    const bad = GROUPS.some(([k, , f]) => Object.keys(f).some((x) => !(Number(p[k][x]) >= 0) || p[k][x] === ''));
    if (bad) return setMessage({ kind: 'error', text: 'Every value must be a number of 0 or more.' });
    if (!note.trim()) return setMessage({ kind: 'error', text: 'Write a short note on what changed and why.' });
    setBusy(true);
    try {
      const saved = await expenseApi.savePolicy(p, effective, note.trim());
      setDraft(null);
      setNote('');
      setMessage({ kind: 'success', text: `Saved as version ${saved.version}. New claims use it from now on.` });
      reload();
    } catch (e) {
      setMessage({ kind: 'error', text: e.message });
    } finally {
      setBusy(false);
    }
  };

  if (loading && !versions) return <Panel><Skeleton rows={6} /></Panel>;
  return (
    <div className="flex flex-col gap-5">
      {error && <Alert variant="error">{error}</Alert>}
      <div className="flex flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-theme-sm text-gray-500">In force</p>
          <p className="text-base font-semibold text-gray-800">
            {current ? `Version ${current.version} · effective ${fmtDate(current.effectiveFrom)}` : 'Built-in values (no version saved yet)'}
          </p>
          {current?.note && <p className="mt-0.5 text-theme-xs text-gray-500">{current.note}{current.updatedByName ? ` · by ${current.updatedByName}` : ''}</p>}
        </div>
        <span className={changed ? CHIP_NEUTRAL : CHIP_LIGHT}>{changed ? 'Unsaved changes' : 'No change'}</span>
      </div>
      {message.text && <Alert variant={message.kind}>{message.text}</Alert>}

      <div className="grid gap-5 lg:grid-cols-2">
        {GROUPS.map(([key, title, fields]) => (
          <Panel key={key} title={title}>
            <div className="grid gap-4 sm:grid-cols-2">
              {Object.entries(fields).map(([f, label]) => (
                <Field key={f} label={label}>
                  <Input type="number" min="0" step="any" value={p[key]?.[f] ?? ''} onChange={(e) => edit((n) => { n[key][f] = num(e.target.value); })} />
                </Field>
              ))}
            </div>
          </Panel>
        ))}
      </div>

      {[['lodging', 'Lodging per night, before GST (Rs)'], ['boarding', 'Boarding per day, before GST (Rs)']].map(([key, title]) => (
        <Panel key={key} title={title} subtitle="Grade by city category. M8 is paid as actual." flush>
          <div className="custom-scrollbar overflow-x-auto">
            <table className={TABLE}>
              <thead className={TABLE_HEAD}><tr><th className={TH}>Grade</th>{CITY_CATS.map((c) => <th key={c} className={TH}>City {c}</th>)}</tr></thead>
              <tbody>
                {GRADE_ROWS.map((g) => (
                  <tr key={g[0]} className={TABLE_ROW}>
                    <td className={`${TD} ${TD_PRIMARY}`}>{rowLabel(g)}</td>
                    {CITY_CATS.map((c) => (
                      <td key={c} className={TD}>
                        {p[key][g[0]] == null ? <span className="text-theme-sm text-gray-400">Actual</span> : <NumberCell value={p[key][g[0]][c]} onChange={(v) => setGrade(key, g, c, v)} />}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      ))}

      <div className="grid gap-5 lg:grid-cols-2">
        {[['da', 'Daily allowance per day (Rs)'], ['ownStay', 'Own stay per night, relatives or own arrangement (Rs)']].map(([key, title]) => (
          <Panel key={key} title={title} flush>
            <table className={TABLE}>
              <thead className={TABLE_HEAD}><tr><th className={TH}>Grade</th><th className={TH}>Rs</th></tr></thead>
              <tbody>
                {GRADE_ROWS.map((g) => (
                  <tr key={g[0]} className={TABLE_ROW}>
                    <td className={`${TD} ${TD_PRIMARY}`}>{rowLabel(g)}</td>
                    <td className={TD}><NumberCell value={p[key][g[0]]} onChange={(v) => setGrade(key, g, null, v)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        ))}
      </div>

      <Panel title="Save as a new version" subtitle="The old version stays in the history below. Claims already submitted keep their result.">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Effective from"><Input type="date" value={effective} onChange={(e) => setEffective(e.target.value)} /></Field>
          <Field label="What changed and why" className="sm:col-span-2 lg:col-span-2"><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Fuel litres for 2W raised to 2.5 per circular 12/2026" /></Field>
          <div className="flex items-end gap-3">
            <Button variant="secondary" disabled={!changed || busy} onClick={() => { setDraft(null); setMessage({ kind: '', text: '' }); }}>Discard</Button>
            <Button isLoading={busy} disabled={!changed || busy} onClick={save}>Save version</Button>
          </div>
        </div>
      </Panel>

      <Panel title="Version history" flush>
        {versions?.length ? (
          <div className="custom-scrollbar overflow-x-auto">
            <table className={TABLE}>
              <thead className={TABLE_HEAD}><tr><th className={TH}>Version</th><th className={TH}>Effective from</th><th className={TH}>Note</th><th className={TH}>By</th><th className={TH}>Saved</th></tr></thead>
              <tbody>
                {versions.map((v, i) => (
                  <tr key={v.version} className={TABLE_ROW}>
                    <td className={`${TD} ${TD_PRIMARY}`}>v{v.version} {i === 0 && <span className={`${CHIP_ACTIVE} ml-2`}>In force</span>}</td>
                    <td className={TD}>{fmtDate(v.effectiveFrom)}</td>
                    <td className={TD}>{v.note || '—'}</td>
                    <td className={TD}>{v.updatedByName || '—'}</td>
                    <td className={TD}>{fmtDateTime(v.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="px-5 py-6 text-theme-sm text-gray-500">No version saved yet. Run the Expense fuel and policy migration first.</p>}
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Petrol rates
// ---------------------------------------------------------------------------------------------
const emptyRate = () => ({ id: '', city: '', state: '', rate: '', rateDate: todayIso() });
const pick = (row, ...names) => {
  const key = Object.keys(row).find((k) => names.some((n) => k.toLowerCase().replace(/[^a-z]/g, '').includes(n)));
  return key ? row[key] : '';
};
const isoOf = (v) => {
  if (!v) return '';
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'number') return new Date(Math.round((v - 25569) * 86400000)).toISOString().slice(0, 10);
  const s = String(v).trim();
  const m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
};

function PetrolTab() {
  const load = useCallback(async () => {
    const [rates, employees] = await Promise.all([expenseApi.petrolRates(), expenseApi.policyEmployees().catch(() => [])]);
    return { rates, employees };
  }, []);
  const { data, loading, error, reload } = useLoad(load);
  const [form, setForm] = useState(emptyRate());
  const [search, setSearch] = useState('');
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState({ kind: '', text: '' });
  const rates = data?.rates ?? [];
  const states = useMemo(() => [...new Set(rates.map((r) => r.state))].sort(), [rates]);
  const asOf = rates.reduce((m, r) => (r.rateDate > m ? r.rateDate : m), '');

  // Sales employees for whom no rate can be found, by state.
  const missing = useMemo(() => {
    const by = {};
    (data?.employees ?? []).filter((e) => isSalesDept(e.department)).forEach((e) => {
      if (petrolRateFor(rates, { subBranch: e.subBranch, branch: e.branch, vehicle: e.vehicle })) return;
      const st = e.vehicle?.rateState || stateOfBranch(e.branch) || 'Branch not in HR file';
      by[st] = (by[st] || 0) + 1;
    });
    return Object.entries(by).sort((a, b) => b[1] - a[1]);
  }, [data, rates]);
  const missingPeople = missing.reduce((s, [, n]) => s + n, 0);

  const shown = rates.filter((r) => !search.trim() || `${r.city} ${r.state}`.toLowerCase().includes(search.trim().toLowerCase()));
  const done = (kind, text) => setMessage({ kind, text });

  const saveRate = async () => {
    setBusy('save');
    try {
      await expenseApi.savePetrolRate({ id: form.id || null, city: form.city.trim() || null, state: form.state.trim(), rate: Number(form.rate), rateDate: form.rateDate });
      done('success', `${form.city.trim() || `${form.state} state rate`}: Rs ${Number(form.rate).toFixed(2)} a litre saved.`);
      setForm(emptyRate());
      reload();
    } catch (e) {
      done('error', e.message);
    } finally {
      setBusy('');
    }
  };
  const remove = async (r) => {
    if (!window.confirm(`Remove the rate for ${r.city || `${r.state} (state rate)`}?`)) return;
    setBusy(r.id);
    try {
      await expenseApi.deletePetrolRate(r.id);
      done('success', `${r.city || `${r.state} state rate`} removed.`);
      reload();
    } catch (e) {
      done('error', e.message);
    } finally {
      setBusy('');
    }
  };

  // Reads City, State, Rate and Date columns from an .xlsx or .csv file, then shows what will change.
  const readFile = async (file) => {
    if (!file) return;
    setBusy('read');
    setPreview(null);
    try {
      const XLSX = await import('xlsx');
      const wb = XLSX.read(await file.arrayBuffer(), { cellDates: true });
      let best = [];
      wb.SheetNames.forEach((name) => {
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[name], { defval: '' })
          .map((r) => ({ city: String(pick(r, 'city')).trim(), state: String(pick(r, 'state')).trim(), rate: Number(pick(r, 'petrolrate', 'rate', 'price')), rateDate: isoOf(pick(r, 'ratedate', 'date', 'asof')) }))
          .filter((r) => r.city && r.state && r.rate > 0 && r.rate < 1000);
        if (rows.length > best.length) best = rows;
      });
      if (!best.length) throw new Error('No sheet has City, State and Rate columns with valid rates. Check the file.');
      const old = new Map(rates.filter((r) => r.city).map((r) => [`${r.state}|${r.city}`.toLowerCase(), r]));
      const changes = best.map((r) => {
        const o = old.get(`${r.state}|${r.city}`.toLowerCase());
        return { ...r, before: o?.rate ?? null, kind: !o ? 'new' : o.rate !== r.rate ? 'changed' : 'same' };
      });
      const keys = new Set(best.map((r) => `${r.state}|${r.city}`.toLowerCase()));
      const dropped = [...old.entries()].filter(([k]) => !keys.has(k)).map(([, r]) => r);
      setPreview({ name: file.name, rows: best, changes, dropped });
    } catch (e) {
      done('error', e.message);
    } finally {
      setBusy('');
    }
  };
  const applyImport = async () => {
    setBusy('import');
    try {
      const res = await expenseApi.importPetrolRates(preview.rows, preview.name);
      done('success', `Petrol rates updated: ${res?.rows ?? preview.rows.length} cities from ${preview.name}. State rates set by HR were kept.`);
      setPreview(null);
      reload();
    } catch (e) {
      done('error', e.message);
    } finally {
      setBusy('');
    }
  };

  if (loading && !data) return <Panel><Skeleton rows={6} /></Panel>;
  return (
    <div className="flex flex-col gap-5">
      {error && <Alert variant="error">{error}</Alert>}
      {message.text && <Alert variant={message.kind}>{message.text}</Alert>}
      <p className="rounded-xl bg-blue-light-50 px-4 py-3 text-theme-sm text-gray-700">
        <span className="font-semibold">How the price is chosen.</span> A fuel claim takes the rate of the employee&apos;s city (HR sub-branch) if the list has it. If not, it takes the state of the HR branch: the state rate entered here, or else the average of that state&apos;s listed cities. HR can also fix the state for one person in Employees. Employees never type the price.
        {asOf && <> Latest rate date: <span className="font-semibold">{fmtDate(asOf)}</span>.</>}
      </p>
      {missingPeople > 0 && (
        <Alert variant="warning">
          <span className="font-semibold text-gray-800">{missingPeople} sales employee{missingPeople === 1 ? '' : 's'} cannot claim fuel yet:</span> no rate for {missing.map(([s, n]) => `${s} (${n})`).join(', ')}. Add a state rate below, or set the branch in the HR file.
        </Alert>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title={form.id ? 'Change a rate' : 'Add a rate'} subtitle="Leave City empty to set a rate for the whole state.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="City (optional)"><Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="e.g. Lucknow" /></Field>
            <Field label="State">
              <Input list="petrol-states" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} placeholder="e.g. Uttar Pradesh" />
              <datalist id="petrol-states">{states.map((s) => <option key={s} value={s} />)}</datalist>
            </Field>
            <Field label="Rate (Rs a litre)"><Input type="number" min="0" step="0.01" value={form.rate} onChange={(e) => setForm({ ...form, rate: e.target.value })} /></Field>
            <Field label="Rate as on"><Input type="date" max={todayIso()} value={form.rateDate} onChange={(e) => setForm({ ...form, rateDate: e.target.value })} /></Field>
          </div>
          <div className="mt-4 flex justify-end gap-3">
            {form.id && <Button variant="secondary" onClick={() => setForm(emptyRate())}>Cancel</Button>}
            <Button isLoading={busy === 'save'} disabled={!form.state.trim() || !(Number(form.rate) > 0) || Boolean(busy)} onClick={saveRate}>{form.id ? 'Save change' : 'Add rate'}</Button>
          </div>
        </Panel>

        <Panel title="Import a new rate list" subtitle="An .xlsx or .csv with City, State, Rate and Rate date columns.">
          <p className="text-theme-sm text-gray-600">You see what changes before anything is saved. The import replaces every city rate. State rates entered here stay.</p>
          <label className={`mt-4 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-brand-500 px-4 py-2.5 text-theme-sm font-medium text-white shadow-theme-xs hover:bg-brand-600 ${busy === 'read' ? 'opacity-70' : ''}`}>
            {busy === 'read' ? 'Reading…' : 'Choose rate file'}
            <input type="file" accept=".xlsx,.xls,.csv" className="hidden" disabled={Boolean(busy)} onChange={(e) => { readFile(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
          {preview && (
            <div className="mt-4 rounded-xl border border-gray-200 p-4">
              <p className="text-theme-sm font-semibold text-gray-800">{preview.name}</p>
              <div className="mt-2 flex flex-wrap gap-2 text-theme-xs">
                <span className={CHIP_LIGHT}>{preview.rows.length} cities</span>
                <span className={CHIP_ACTIVE}>{preview.changes.filter((c) => c.kind === 'new').length} new</span>
                <span className={CHIP_NEUTRAL}>{preview.changes.filter((c) => c.kind === 'changed').length} changed</span>
                <span className={CHIP_LIGHT}>{preview.dropped.length} not in the file (will be removed)</span>
              </div>
              {preview.changes.some((c) => c.kind !== 'same') && (
                <ul className="custom-scrollbar mt-3 max-h-40 overflow-auto text-theme-xs text-gray-600">
                  {preview.changes.filter((c) => c.kind !== 'same').map((c) => (
                    <li key={`${c.state}|${c.city}`}>{c.city}, {c.state}: {c.before != null ? `Rs ${c.before.toFixed(2)} → ` : 'new, '}Rs {c.rate.toFixed(2)}</li>
                  ))}
                </ul>
              )}
              <div className="mt-3 flex justify-end gap-3">
                <Button size="sm" variant="secondary" onClick={() => setPreview(null)}>Cancel</Button>
                <Button size="sm" isLoading={busy === 'import'} disabled={Boolean(busy)} onClick={applyImport}>Apply {preview.rows.length} rates</Button>
              </div>
            </div>
          )}
        </Panel>
      </div>

      <Panel flush title={`Rates (${rates.length})`} right={
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="City or state" aria-label="Search rates"
          className="h-10 w-full rounded-full border border-gray-200 bg-gray-50 px-4 text-theme-sm focus:border-brand-300 focus:bg-white focus:outline-none sm:w-64" />
      }>
        <div className="custom-scrollbar max-h-[560px] overflow-auto">
          <table className={TABLE}>
            <thead className={TABLE_HEAD}><tr><th className={TH}>City</th><th className={TH}>State</th><th className={`${TH} text-right`}>Rs a litre</th><th className={TH}>As on</th><th className={TH}>Source</th><th className={TH} /></tr></thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id} className={TABLE_ROW}>
                  <td className={`${TD} ${TD_PRIMARY}`}>{r.city || <span className={CHIP_NEUTRAL}>State rate</span>}</td>
                  <td className={TD}>{r.state}</td>
                  <td className={`${TD} text-right tabular-nums`}>{r.rate.toFixed(2)}</td>
                  <td className={TD}>{fmtDate(r.rateDate)}</td>
                  <td className={TD}><span className="text-theme-xs text-gray-500">{r.source || '—'}</span></td>
                  <td className={`${TD} whitespace-nowrap text-right`}>
                    <button type="button" className="mr-3 text-theme-sm font-medium text-brand-600 hover:underline" onClick={() => setForm({ id: r.id, city: r.city, state: r.state, rate: String(r.rate), rateDate: r.rateDate })}>Edit</button>
                    <button type="button" className="text-theme-sm font-medium text-error-600 hover:underline disabled:opacity-50" disabled={busy === r.id} onClick={() => remove(r)}>Remove</button>
                  </td>
                </tr>
              ))}
              {shown.length === 0 && <tr><td colSpan={6} className="px-6 py-10 text-center text-theme-sm text-gray-500">{rates.length ? 'No rate matches.' : 'No petrol rates yet. Run the Expense fuel and policy migration, or import a rate file.'}</td></tr>}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
