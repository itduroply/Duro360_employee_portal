// Domestic Travel Policy DIL/HRP/017-3 as set out in the Expense Module BRD/FRD
// v1.2 (sections 7.1, 7.5, 7.6, 7.7). Amounts are in rupees, before GST.
// Change a value here only when the policy owner changes the policy.

export const GRADES = ['M0', 'M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7', 'M8'];

const CITIES_A = ['Bengaluru', 'Delhi', 'Faridabad', 'Gurgaon', 'Mumbai', 'Noida'];
const CITIES_B = ['Ahmedabad', 'Bhopal', 'Bhubaneswar', 'Chandigarh', 'Chennai', 'Cochin', 'Guwahati', 'Hyderabad', 'Indore', 'Jaipur', 'Kolkata', 'Lucknow', 'Ludhiana', 'Mohali', 'Nagpur', 'Panchkula', 'Patna', 'Pune', 'Ranchi', 'Surat', 'Vijayawada'];
const CITIES_C = ['Agartala', 'Agra', 'Akola', 'Aligarh', 'Amravati', 'Aurangabad', 'Ayodhya', 'Berhampur', 'Bhagalpur', 'Bhilwara', 'Bilaspur', 'Calicut', 'Coimbatore', 'Cuttack', 'Dehradun', 'Dhanbad', 'Dibrugarh', 'Durgapur', 'Ghaziabad', 'Greater Noida', 'Gulbarga', 'Gwalior', 'Hubli', 'Jabalpur', 'Jalandhar', 'Jammu', 'Jamshedpur', 'Jewar', 'Jodhpur', 'Jorhat', 'Kanpur', 'Karimnagar', 'Karnal', 'Kolhapur', 'Kota', 'Madurai', 'Malda', 'Mangalore', 'Mehsana', 'Muzaffarpur', 'Mysore', 'Nanded', 'Nashik', 'Palanpur', 'Panipat', 'Prayagraj', 'Raipur', 'Rajkot', 'Rourkela', 'Satna', 'Shillong', 'Siliguri', 'Thrissur', 'Tinsukia', 'Tirupati', 'Trichy', 'Trivandrum', 'Udaipur', 'Vadodara', 'Varanasi', 'Vizag', 'Warangal'];
// Places the policy list names as category D, plus the plant town.
const CITIES_D = ['Shapar', 'Zirakpur', 'Sonipat', 'Perumbavoor'];

export const CITIES = [
  ...CITIES_A.map((name) => ({ name, cat: 'A' })),
  ...CITIES_B.map((name) => ({ name, cat: 'B' })),
  ...CITIES_C.map((name) => ({ name, cat: 'C' })),
  ...CITIES_D.map((name) => ({ name, cat: 'D' })),
].sort((a, b) => a.name.localeCompare(b.name));

// Every place that Annexure A does not name is category D.
export function cityCategory(city) {
  return CITIES.find((c) => c.name.toLowerCase() === String(city || '').toLowerCase())?.cat ?? 'D';
}

// Rows by grade; M0 and M1 share one row in the policy. null = paid as actual.
const ROW = (a, b, c, d) => ({ A: a, B: b, C: c, D: d });
const M1 = (...v) => ({ M0: ROW(...v), M1: ROW(...v) });
export const LODGING = {
  M8: ROW(null, null, null, null),
  M7: ROW(8000, 6500, 5000, 4500),
  M6: ROW(8000, 6500, 5000, 4500),
  M5: ROW(7000, 6000, 5000, 4500),
  M4: ROW(6000, 5000, 4500, 4000),
  M3: ROW(4250, 4000, 3750, 3250),
  M2: ROW(3000, 3000, 2500, 2000),
  ...M1(2500, 2000, 1750, 1500),
};
export const BOARDING = {
  M8: ROW(null, null, null, null),
  M7: ROW(1870, 1650, 1375, 1100),
  M6: ROW(1870, 1650, 1375, 1100),
  M5: ROW(1375, 1375, 1100, 825),
  M4: ROW(990, 880, 825, 550),
  M3: ROW(880, 770, 660, 495),
  M2: ROW(770, 660, 550, 440),
  ...M1(660, 550, 440, 385),
};
export const DAILY_ALLOWANCE = { M8: 2000, M7: 1500, M6: 1000, M5: 600, M4: 500, M3: 400, M2: 300, M1: 200, M0: 200 };
export const OWN_STAY = { M8: 4000, M7: 3000, M6: 2500, M5: 2000, M4: 1500, M3: 1200, M2: 1000, M1: 600, M0: 600 };

// Limits and windows. HR can change these in Policy and setup (table expense_policy).
export const LIMITS = { variancePct: 10, maxStayDays: 10, submitWindowHours: 72, sameDayHours: 8 };
// Monthly fuel and own-vehicle maintenance (policy 7.9).
export const FUEL = {
  litresPerDay2W: 2, litresPerDay4W: 5, nsmExceptionLitres4W: 4,
  beyondKmPerDay2W: 60, ratePerKmBeyond2W: 4, maintenanceCap2W: 1000, maintenanceCap4W: 2000,
};

// The values above, as one object in the shape saved in expense_policy.params.
export function policyParams() {
  const copy = (o) => JSON.parse(JSON.stringify(o));
  return { limits: copy(LIMITS), fuel: copy(FUEL), lodging: copy(LODGING), boarding: copy(BOARDING), da: copy(DAILY_ALLOWANCE), ownStay: copy(OWN_STAY) };
}

// Puts a saved policy version in place of the values above. Missing keys keep their value.
export function applyPolicy(params) {
  if (!params) return;
  const fill = (target, source) => {
    if (!source) return;
    Object.keys(source).forEach((k) => {
      const v = source[k];
      target[k] = v && typeof v === 'object' ? { ...v } : v;
    });
  };
  fill(LIMITS, params.limits);
  fill(FUEL, params.fuel);
  fill(LODGING, params.lodging);
  fill(BOARDING, params.boarding);
  fill(DAILY_ALLOWANCE, params.da);
  fill(OWN_STAY, params.ownStay);
}

const tolerance = () => (Number(LIMITS.variancePct) || 0) / 100;

// Train classes, best first within a rank.
export const TRAIN_CLASSES = [
  { name: 'Sleeper', rank: 1 },
  { name: 'AC III', rank: 2 },
  { name: 'AC II', rank: 3 },
  { name: 'AC Chair Car', rank: 3 },
  { name: 'AC I', rank: 4 },
  { name: 'Executive Chair Car', rank: 4 },
];

const gradeNo = (grade) => Number(String(grade).replace('M', '')) || 0;

// 'ok', 'needs-tr' (allowed only with an approved travel request) or 'exception'.
export function trainStatus(grade, className) {
  const rank = TRAIN_CLASSES.find((c) => c.name === className)?.rank ?? 0;
  const g = gradeNo(grade);
  if (g >= 5) return 'ok';
  if (g >= 3) return rank <= 3 ? 'ok' : 'exception';
  if (g === 2) return rank <= 2 ? 'ok' : rank === 3 ? 'needs-tr' : 'exception';
  if (g === 1) return rank <= 2 ? 'ok' : 'exception';
  return rank <= 1 ? 'ok' : rank === 2 ? 'needs-tr' : 'exception'; // M0: stricter row (BRD open item 21)
}

export function bestTrainClass(grade) {
  const g = gradeNo(grade);
  if (g >= 5) return 'AC I';
  if (g >= 3) return 'AC II';
  if (g >= 1) return 'AC III';
  return 'Sleeper';
}

// Air: M5 and above entitled; M4 between states needs approval within a state; M3 needs approval.
export function airEntitled(grade) {
  return gradeNo(grade) >= 5;
}
export function carEntitled(grade) {
  return gradeNo(grade) >= 5;
}

// Local modes by grade (BRD 7.6, home location column).
const LOCAL_MODES_BY_BAND = [
  [5, ['Car / taxi (Ola, Uber)']],
  [4, ['Car / taxi (Ola, Uber)']],
  [3, ['Car / taxi (Ola, Uber)', 'Auto', 'Bus', 'Metro']],
  [2, ['Bus', 'Auto', 'Metro']],
  [0, ['Bus', 'Rickshaw / e-rickshaw', 'Auto', 'Metro']],
];
export const ALL_LOCAL_MODES = ['Car / taxi (Ola, Uber)', 'Auto', 'Bus', 'Metro', 'Rickshaw / e-rickshaw'];
export function localModesFor(grade) {
  const g = gradeNo(grade);
  return (LOCAL_MODES_BY_BAND.find(([min]) => g >= min) ?? LOCAL_MODES_BY_BAND.at(-1))[1];
}

// Expense types per claim card. `bill`: 'yes' needs a bill, 'opt' optional, 'auto' calculated.
export const OUTSTATION_TYPES = [
  { key: 'fare', label: 'Fare (ticket)', head: 'Travelling', bill: 'yes' },
  { key: 'lodging', label: 'Lodging (hotel)', head: 'Travelling', bill: 'yes', needsGst: true },
  { key: 'boarding', label: 'Boarding (food)', head: 'Travelling', bill: 'opt' },
  { key: 'ownstay', label: 'Own stay (relatives / own arrangement)', head: 'Travelling', bill: 'auto' },
  { key: 'guesthouse', label: 'Guest house / course charges', head: 'Travelling', bill: 'yes' },
  { key: 'taxi', label: 'Local conveyance at destination (taxi / auto)', head: 'Conveyance', bill: 'yes' },
  { key: 'toll', label: 'Toll and parking', head: 'Conveyance', bill: 'yes' },
  { key: 'agency', label: 'Travel agency fee', head: 'Travelling', bill: 'yes' },
  { key: 'laundry', label: 'Laundry', head: 'Travelling', bill: 'opt' },
  { key: 'sundry', label: 'Sundry', head: 'Travelling', bill: 'opt' },
];
export const LOCAL_TYPES = [
  { key: 'conv', label: 'Local conveyance', head: 'Conveyance', bill: 'opt', needsMode: true },
  { key: 'toll', label: 'Toll', head: 'Conveyance', bill: 'yes' },
  { key: 'parking', label: 'Parking', head: 'Conveyance', bill: 'yes' },
  { key: 'repair', label: 'Vehicle repair & maintenance', head: 'Vehicle Maintenance', bill: 'opt' },
];
export const OTHER_TYPES = [
  { key: 'marketing', label: 'Marketing & selling expense', head: 'Marketing & Selling', bill: 'opt' },
  { key: 'promotion', label: 'Sales promotion', head: 'Sales Promotion', bill: 'opt' },
  { key: 'postage', label: 'Postage and courier', head: 'Other', bill: 'yes' },
  { key: 'printing', label: 'Printing and stationery', head: 'Other', bill: 'yes' },
  { key: 'food', label: 'Food voucher', head: 'Other', bill: 'opt' },
  { key: 'other', label: 'Other business expense', head: 'Other', bill: 'opt' },
];
// Monthly fuel claim (Local Conveyance > Monthly fuel, petrol proforma, Form 3). The day grid is
// turned into 'fuel' lines when the claim is saved; 'extrakm' is worked out; 'maintenance' is typed.
export const FUEL_TYPES = [
  { key: 'fuel', label: 'Fuel (petrol slip)', head: 'Fuel', bill: 'yes' },
  { key: 'extrakm', label: 'Extra km allowance (two-wheeler)', head: 'Fuel', bill: 'auto' },
  { key: 'maintenance', label: 'Vehicle maintenance (monthly)', head: 'Vehicle Maintenance', bill: 'yes' },
];
export const TYPES_BY_CARD = { outstation: OUTSTATION_TYPES, local: LOCAL_TYPES, other: OTHER_TYPES, fuel: FUEL_TYPES };
// The type list for a claim: a monthly fuel claim is card 'local' with kind 'fuel'.
export const typesFor = (claim) => TYPES_BY_CARD[claim?.kind === 'fuel' ? 'fuel' : claim?.card] ?? [];

export const DAY_STATUSES = [
  { key: 'worked', label: 'Worked' },
  { key: 'leave', label: 'Leave' },
  { key: 'tour', label: 'Tour' },
  { key: 'holiday', label: 'Holiday (exigency)' },
];

// Sales team = HR department Sales or Sales & Marketing. The monthly fuel scheme is for them (policy 7.9).
export const isSalesDept = (department) => /^sales( & marketing)?$/i.test(String(department || '').trim());

// HR branch names that are not plain state names.
const BRANCH_STATE = {
  'DELHI BRANCH OFFICE': 'Delhi', 'DELHI CORPORATE OFFICE': 'Delhi', 'WESTERN U.P': 'Uttar Pradesh', 'CENTRAL U.P.': 'Uttar Pradesh',
  'ORISSA': 'Odisha', 'KOLKATA(H.O)': 'West Bengal', 'RAJKOT FACTORY': 'Gujarat',
};
const titleCase = (s) => String(s || '').toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());
export function stateOfBranch(branch) {
  const b = String(branch || '').trim().toUpperCase();
  if (!b) return '';
  return BRANCH_STATE[b] || titleCase(b);
}

const squash = (s) => String(s || '').toLowerCase().replace(/[^a-z]/g, '');
/**
 * Petrol price for an employee. Order: the state HR set on the vehicle; else the employee's city
 * (HR sub-branch) when the list has it; else the state of the HR branch. A state takes HR's state
 * rate if there is one, else the average of that state's listed cities. Employees never type it.
 * rates: [{ city, state, rate, rateDate }]. Returns { rate, label, date } or null.
 */
export function petrolRateFor(rates = [], profile = {}) {
  const cityRows = rates.filter((r) => r.city);
  const forState = (state) => {
    if (!state) return null;
    const own = rates.find((r) => !r.city && squash(r.state) === squash(state));
    if (own) return { rate: Number(own.rate), label: `${own.state} state rate (set by HR)`, date: own.rateDate };
    const list = cityRows.filter((r) => squash(r.state) === squash(state));
    if (!list.length) return null;
    const avg = Math.round((list.reduce((s, r) => s + Number(r.rate), 0) / list.length) * 100) / 100;
    return { rate: avg, label: `${list[0].state} state rate (average of ${list.length} listed ${list.length === 1 ? 'city' : 'cities'})`, date: list[0].rateDate };
  };
  const override = profile.vehicle?.rateState;
  if (override) return forState(override);
  const place = squash(profile.subBranch) || squash(profile.baseCity);
  if (place) {
    const hit = cityRows.find((r) => String(r.city).split('/').map(squash).some((part) => part.length >= 4 && (place.includes(part) || part === place)));
    if (hit) return { rate: Number(hit.rate), label: `${hit.city} city rate`, date: hit.rateDate };
  }
  return forState(stateOfBranch(profile.branch));
}

// Totals of a monthly fuel claim. lines: the 'fuel' and 'extrakm' lines worked out from the day grid,
// plus the maintenance lines the employee typed.
export function fuelTotals(claim) {
  const rate = Number(claim.petrolRate?.rate) || 0;
  const days = claim.days || [];
  const isWorkDay = (d) => d.status === 'worked' || d.status === 'holiday';
  let litres = 0;
  let extraKm = 0;
  const fuelLines = [];
  days.forEach((d) => {
    const l = Number(d.litres) || 0;
    if (isWorkDay(d) && claim.vehicleType === '2W' && Number(d.km) > FUEL.beyondKmPerDay2W) extraKm += Number(d.km) - FUEL.beyondKmPerDay2W;
    if (l <= 0 || !isWorkDay(d)) return; // leave and tour days are blocked by the policy check, never paid
    litres += l;
    fuelLines.push({ type: 'fuel', date: d.date, amount: Math.round(l * rate), gst: '', particulars: `${l} L${d.km ? ` · ${d.km} km` : ''} · Rs ${rate.toFixed(2)}/L`, billName: d.billName || '' });
  });
  const workingDays = days.filter(isWorkDay).length;
  const extraAmount = Math.round(extraKm * FUEL.ratePerKmBeyond2W);
  const maintenance = (claim.lines || []).filter((l) => l.type === 'maintenance');
  const lines = [
    ...fuelLines,
    ...(extraAmount > 0 ? [{ type: 'extrakm', date: days.at(-1)?.date || '', amount: extraAmount, gst: '', particulars: `${extraKm} km above ${FUEL.beyondKmPerDay2W} km a day × Rs ${FUEL.ratePerKmBeyond2W}`, billName: '' }] : []),
    ...maintenance,
  ];
  const fuelAmount = fuelLines.reduce((s, l) => s + l.amount, 0);
  const maintenanceAmount = maintenance.reduce((s, l) => s + (Number(l.amount) || 0), 0);
  return { rate, litres, workingDays, extraKm, extraAmount, fuelAmount, maintenanceAmount, total: fuelAmount + extraAmount + maintenanceAmount, lines };
}

// Financial year (April to March) start of a date, as yyyy-mm-dd.
const fyStart = (iso) => {
  const y = +iso.slice(0, 4);
  return +iso.slice(5, 7) >= 4 ? `${y}-04-01` : `${y - 1}-04-01`;
};

/**
 * Policy check of a monthly fuel claim (policy 7.9). ctx: { department, vehicle, grade }; on a
 * submitted claim it comes from claim.fuelContext, so reviewers see what the employee saw.
 */
function evaluateFuel(claim, { grade, profile = {} }) {
  const issues = [];
  const block = (msg, rule, field) => issues.push({ level: 'block', msg, rule, field });
  const flag = (msg, rule) => issues.push({ level: 'flag', msg, rule });
  const overBy = (pct, msg, rule) => issues.push({ level: pct > LIMITS.variancePct ? 'exception' : 'variance', msg, rule });
  const ctx = claim.fuelContext || { department: profile.department, vehicle: profile.vehicle };
  const vehicle = ctx.vehicle;
  const type = claim.vehicleType;
  const g = gradeNo(grade);
  const today = todayIso();

  if (!claim.month) block('Choose the claim month.', 'V-01', 'month');
  else if (claim.month > today.slice(0, 7)) block('The claim month is in the future.', 'R-02', 'month');
  if (!vehicle?.type) block('No vehicle is on your profile yet. Ask HR to add your vehicle in Policy and setup.', 'F-01', 'vehicleType');
  else {
    if (type && vehicle.type !== type) block(`Your profile shows a ${vehicle.type}, but this claim says ${type}. Choose the matching vehicle.`, 'F-01', 'vehicleType');
    if (!vehicle.dlValid) block('Ask HR to record a valid driving licence on your profile.', 'F-02', 'vehicleType');
    if (type === '4W' && !vehicle.ownershipProof) block('A four-wheeler claim needs ownership proof on your profile. Ask HR to add it.', 'F-02', 'vehicleType');
  }
  const rate = Number(claim.petrolRate?.rate) || 0;
  const days = claim.days || [];
  if (!rate && days.some((d) => Number(d.litres) > 0)) block('No petrol rate is set for your place. Ask HR to add the rate for your state.', 'F-03', 'days');
  if (!isSalesDept(ctx.department)) issues.push({ level: 'exception', msg: 'The monthly fuel scheme is for the sales team (policy 7.9). Outside sales, claim actual petrol with bills under Daily local travel, with your HOD\'s approval.', rule: 'F-04' });
  if (type === '4W' && g < 4) issues.push({ level: 'exception', msg: `Four-wheeler fuel is for grade M4 and above (policy 7.9). Grade ${grade} is not entitled.${g === 3 ? ' A DBM or Sales Manager at M3 needs NSM approval.' : ''}`, rule: 'F-05' });
  if (type === '2W' && g < 1) issues.push({ level: 'exception', msg: `Two-wheeler fuel is for grade M1 and above (policy 7.9). Grade ${grade} is not entitled.`, rule: 'F-05' });

  if (!days.some((d) => Number(d.litres) > 0) && !(claim.lines || []).some((l) => l.type === 'maintenance')) block('Enter the litres for at least one day, or add a maintenance bill.', 'V-02', 'days');
  const fy = fyStart(today);
  days.forEach((d) => {
    const work = d.status === 'worked' || d.status === 'holiday';
    const litres = Number(d.litres) || 0;
    const when = fmtDay(d.date);
    if (claim.month && d.date && d.date.slice(0, 7) !== claim.month) block(`${when}: the date is outside the claim month.`, 'V-03', 'days');
    if (d.date > today) block(`${when}: the date is in the future.`, 'R-02', 'days');
    if (!work && litres > 0) block(`${when}: fuel cannot be claimed on a ${d.status} day. Clear the litres or change the day.`, 'F-06', 'days');
    if (work && litres > 0) {
      if (!d.billName) block(`${when}: attach the petrol slip.`, 'V-04', 'days');
      if (d.date && d.date < fy) block(`${when}: a bill from a previous financial year cannot be claimed.`, 'F-07', 'days');
    }
    if (d.status === 'holiday' && litres > 0) flag(`${when}: work on a holiday counts only in an exigency, with the Branch or Regional Manager's approval (policy 7.9 c).`, 'F-08');
  });

  const t = fuelTotals(claim);
  const perDay = type === '4W' ? (g === 3 ? FUEL.nsmExceptionLitres4W : FUEL.litresPerDay4W) : FUEL.litresPerDay2W;
  const allowed = t.workingDays * perDay;
  if (allowed > 0 && t.litres > allowed) {
    const pct = ((t.litres - allowed) / allowed) * 100;
    overBy(pct, `Fuel: ${t.litres.toFixed(1)} litres against ${allowed.toFixed(1)} allowed (${t.workingDays} working days × ${perDay} L), ${pct.toFixed(1)}% over.`, 'F-09');
  }
  if (t.extraKm > 0) flag(`${t.extraKm} km above ${FUEL.beyondKmPerDay2W} km a day: ${money(t.extraAmount)} at Rs ${FUEL.ratePerKmBeyond2W} a km is added (policy 7.9).`, 'F-10');

  (claim.lines || []).filter((l) => l.type === 'maintenance').forEach((l, i) => {
    const n = `Maintenance ${i + 1}`;
    if (!(Number(l.amount) > 0)) block(`${n}: amount must be above zero.`, 'V-02', `line-${i}`);
    if (!l.date) block(`${n}: date is missing.`, 'V-02', `line-${i}`);
    else if (claim.month && l.date.slice(0, 7) !== claim.month) block(`${n}: the date is outside the claim month.`, 'V-03', `line-${i}`);
    if (!l.billName) block(`${n}: attach the garage or repair bill.`, 'V-04', `line-${i}`);
  });
  const cap = type === '4W' ? FUEL.maintenanceCap4W : FUEL.maintenanceCap2W;
  if (t.maintenanceAmount > cap) {
    const pct = ((t.maintenanceAmount - cap) / cap) * 100;
    overBy(pct, `Vehicle maintenance: ${money(t.maintenanceAmount)} against a monthly limit of ${money(cap)} (${pct.toFixed(1)}% over).`, 'F-11');
  }

  const level = (l) => issues.some((i) => i.level === l);
  const result = level('block') ? 'Blocked' : level('exception') ? 'Exception' : level('variance') ? 'Variance' : 'Within policy';
  return { result, issues, route: buildRoute(result) };
}
const fmtDay = (iso) => (iso ? new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: 'UTC' }) : 'A day');

const PERSONAL_WORDS = /\b(spa|alcohol|liquor|beer|wine|movie|cinema|medicine|medical|pharmacy|doctor|hospital)\b/i;

// ---- date helpers (ISO yyyy-mm-dd strings) ----
export const todayIso = () => new Date().toISOString().slice(0, 10);
const toUtc = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
export const daysBetween = (from, to) => Math.round((toUtc(to) - toUtc(from)) / 86400000);

// The 72-hour window starts at the end of the return day (00:00 next day).
export function submitDeadline(returnDate) {
  if (!returnDate) return null;
  return new Date(toUtc(returnDate) + 86400000 + LIMITS.submitWindowHours * 3600000 - 5.5 * 3600000);
}
export function hoursLeft(returnDate, now = new Date()) {
  const d = submitDeadline(returnDate);
  return d ? Math.floor((d - now) / 3600000) : null;
}

export const money = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

// Nights of a hotel or own-stay line: check-out minus check-in; one date clicked twice is one night.
export const nightsOf = (line) => (line.date && line.checkout ? Math.max(1, daysBetween(line.date, line.checkout)) : 0);

function nightSet(line) {
  const set = new Set();
  const n = nightsOf(line);
  for (let i = 0; i < n; i += 1) set.add(new Date(toUtc(line.date) + i * 86400000).toISOString().slice(0, 10));
  return set;
}

// Daily allowance is worked out by the system, never typed.
export function dailyAllowance(claim, grade) {
  if (claim.card !== 'outstation' || !claim.claimDA || !claim.departDate || !claim.returnDate) return 0;
  const rate = DAILY_ALLOWANCE[grade] ?? 0;
  const days = daysBetween(claim.departDate, claim.returnDate) + 1;
  if (days === 1) return Number(claim.hoursAtDest) > LIMITS.sameDayHours ? Math.round(rate / 2) : 0;
  return rate * days;
}

// Amount of one line as it counts toward the claim (own stay is calculated).
export function lineAmount(line, grade) {
  if (line.type === 'ownstay') return (OWN_STAY[grade] ?? 0) * nightsOf(line);
  return Number(line.amount) || 0;
}

export function claimTotal(claim, grade) {
  if (claim.kind === 'fuel') return fuelTotals(claim).total;
  return claim.lines.reduce((s, l) => s + lineAmount(l, grade), 0) + dailyAllowance(claim, grade);
}

export function netPayable(claim, grade, advanceBalance = 0) {
  const gross = claimTotal(claim, grade);
  const company = (Number(claim.ticketPaid) || 0) + (Number(claim.hotelPaid) || 0);
  const afterCompany = gross - company;
  const advance = Math.min(Math.max(advanceBalance, 0), Math.max(afterCompany, 0));
  return { gross, company, advance, net: afterCompany - advance };
}

function overLimit(amount, limit) {
  if (limit == null || amount <= limit) return 0;
  return (amount - limit) / limit;
}

/**
 * Checks one claim against the policy. Returns the result
 * (Within policy | Variance | Exception | Blocked), every issue with its rule,
 * and the approval route. Blocked claims cannot be submitted.
 */
export function evaluateClaim(claim, { grade, travelRequests = [], profile } = {}) {
  if (claim.kind === 'fuel') return evaluateFuel(claim, { grade, profile });
  const issues = [];
  const block = (msg, rule, field) => issues.push({ level: 'block', msg, rule, field });
  const exception = (msg, rule) => issues.push({ level: 'exception', msg, rule });
  const variance = (msg, rule) => issues.push({ level: 'variance', msg, rule });
  const flag = (msg, rule) => issues.push({ level: 'flag', msg, rule });
  const today = todayIso();
  const out = claim.card === 'outstation';
  const types = TYPES_BY_CARD[claim.card] ?? [];
  const approvedTr = travelRequests.find((t) => t.id === claim.linkedTr && t.status === 'Approved');

  if (!String(claim.purpose || '').trim()) block('Purpose is missing.', 'V-01', 'purpose');
  if (out) {
    if (!claim.fromCity) block('From city is missing.', 'V-01', 'fromCity');
    if (!claim.toCity) block('To city is missing.', 'V-01', 'toCity');
    if (!claim.departDate || !claim.returnDate) block('Departure and return dates are missing.', 'V-01', 'departDate');
    else {
      if (claim.returnDate < claim.departDate) block('Return date is before the departure date.', 'R-02', 'returnDate');
      if (claim.returnDate > today) block('Return date is in the future.', 'R-02', 'returnDate');
    }
    if (claim.mode === 'train' && !claim.trainClass) block('Choose the train class.', 'V-06', 'trainClass');
  } else if (!claim.claimDate) {
    block('Claim date is missing.', 'V-01', 'claimDate');
  } else if (claim.claimDate > today) {
    block('Claim date is in the future.', 'R-02', 'claimDate');
  }
  if (claim.lines.length === 0 && dailyAllowance(claim, grade) === 0) block('Add at least one expense line.', 'V-02', 'lines');

  // Outstation entitlements.
  if (out && claim.mode === 'train' && claim.trainClass) {
    const s = trainStatus(grade, claim.trainClass);
    if (s === 'exception' || (s === 'needs-tr' && !approvedTr)) exception(`${claim.trainClass} is above the train entitlement of grade ${grade}.`, 'R-16');
  }
  if (out && claim.mode === 'air' && !airEntitled(grade) && !approvedTr) exception(`Air travel is outside the entitlement of grade ${grade} without an approved travel request.`, 'R-17');
  if (out && claim.mode === 'car' && !carEntitled(grade) && !approvedTr) exception(`Car or taxi is outside the entitlement of grade ${grade} without an approved travel request.`, 'R-19');
  if (out && claim.mode === 'own' && !approvedTr) exception('Personal vehicle needs an approved travel request.', 'R-20');

  const nights = out && claim.departDate && claim.returnDate ? Math.max(0, daysBetween(claim.departDate, claim.returnDate)) : 0;
  if (out && nights + 1 > LIMITS.maxStayDays) exception(`Stay of ${nights + 1} days is more than ${LIMITS.maxStayDays} days at one place.`, 'R-07');
  if (out && claim.departDate && claim.returnDate && claim.returnDate >= claim.departDate) {
    const late = hoursLeft(claim.returnDate);
    if (late != null && late < 0) flag('Submitted after the 72-hour window. The manager will be alerted.', 'R-04');
  }

  const cat = cityCategory(claim.toCity);
  const hotelNights = new Set();
  let ownNights = new Set();
  claim.lines.forEach((l, i) => {
    const t = types.find((x) => x.key === l.type);
    const n = `Line ${i + 1}`;
    if (!t) return block(`${n}: choose an expense type.`, 'V-02', `line-${i}`);
    if (t.bill !== 'auto' && !(Number(l.amount) > 0)) block(`${n}: amount must be above zero.`, 'V-02', `line-${i}`);
    if (!l.date) block(`${n}: date is missing.`, 'V-02', `line-${i}`);
    else if (out && claim.departDate && claim.returnDate && (l.date < claim.departDate || l.date > claim.returnDate)) block(`${n}: date is outside the trip dates.`, 'V-03', `line-${i}`);
    if (t.bill === 'yes' && !l.billName) block(`${n}: attach the bill.`, 'V-04', `line-${i}`);
    if (PERSONAL_WORDS.test(l.particulars || '')) exception(`${n}: personal or medical item cannot be reimbursed.`, 'R-08');
    if (Number(l.gst) > Number(l.amount)) block(`${n}: GST is more than the amount.`, 'V-04', `line-${i}`);
    const base = Math.max(0, (Number(l.amount) || 0) - (Number(l.gst) || 0));

    if (claim.companyStay && ['lodging', 'boarding', 'ownstay'].includes(l.type)) block(`${n}: the company arranged the stay. Only daily allowance is paid.`, 'V-08', `line-${i}`);
    if (['lodging', 'ownstay'].includes(l.type)) {
      if (!l.checkout) block(`${n}: check-out date is missing.`, 'V-03', `line-${i}`);
      else if (l.checkout < l.date) block(`${n}: check-out is before check-in.`, 'V-03', `line-${i}`);
      else if (out && claim.returnDate && l.checkout > claim.returnDate) block(`${n}: check-out is after the return date.`, 'V-03', `line-${i}`);
    }
    if (l.type === 'lodging') {
      if (String(l.gstNo || '').trim().length !== 15) block(`${n}: hotel GST number must be 15 characters.`, 'V-05', `line-${i}`);
      nightSet(l).forEach((d) => hotelNights.add(d));
      const limit = LODGING[grade]?.[cat];
      const over = overLimit(base, limit == null ? null : limit * nightsOf(l));
      if (over > tolerance()) exception(`${n}: lodging ${money(base)} is ${Math.round(over * 100)}% over the ${money(limit * nightsOf(l))} limit (grade ${grade}, city ${cat}).`, 'R-06');
      else if (over > 0) variance(`${n}: lodging ${money(base)} is ${Math.round(over * 100)}% over the ${money(limit * nightsOf(l))} limit (grade ${grade}, city ${cat}).`, 'R-06');
    }
    if (l.type === 'ownstay') nightSet(l).forEach((d) => (ownNights = ownNights.add(d)));
    if (l.type === 'boarding') {
      const days = Math.max(1, Number(l.days) || 1);
      const limit = BOARDING[grade]?.[cat];
      const over = overLimit(base, limit == null ? null : limit * days);
      if (over > tolerance()) exception(`${n}: boarding ${money(base)} is ${Math.round(over * 100)}% over the ${money(limit * days)} limit.`, 'R-06');
      else if (over > 0) variance(`${n}: boarding ${money(base)} is ${Math.round(over * 100)}% over the ${money(limit * days)} limit.`, 'R-06');
    }
    if (t.needsMode || l.type === 'taxi') {
      if (!l.place) block(`${n}: place visited is missing.`, 'V-06', `line-${i}`);
      if (t.needsMode) {
        if (!l.mode) block(`${n}: choose the mode.`, 'V-06', `line-${i}`);
        else if (!localModesFor(grade).includes(l.mode)) exception(`${n}: ${l.mode} is outside the local entitlement of grade ${grade}.`, 'R-23');
        if (l.mode === 'Car / taxi (Ola, Uber)' && !l.billName) block(`${n}: a taxi line needs a receipt.`, 'R-24', `line-${i}`);
      }
    }
  });
  if ([...hotelNights].some((d) => ownNights.has(d))) block('A hotel line and an own-stay line cover the same night.', 'V-08', 'lines');

  const level = (l) => issues.some((i) => i.level === l);
  const result = level('block') ? 'Blocked' : level('exception') ? 'Exception' : level('variance') ? 'Variance' : 'Within policy';
  return { result, issues, route: buildRoute(result, issues, claim) };
}

// The claim route (same as expense_build_steps in the database): Reporting
// Manager, then HR (the HR Head when the claim is against policy), then
// Accounts Level 1 (check), Accounts Level 2 (approve), and Accounts Level 1
// again to make the payment and mark it done.
export function buildRoute(result) {
  const against = result === 'Variance' || result === 'Exception';
  return ['Reporting Manager', against ? 'HR Head' : 'HR', 'Accounts Level 1', 'Accounts Level 2', 'Payment (Accounts Level 1)'];
}

// Payment modes Accounts Level 1 can choose (same list as expense_pay).
export const PAYMENT_MODES = ['NEFT', 'RTGS', 'IMPS', 'Cheque', 'Cash', 'With salary'];

export const ADVANCE_ROUTE = ['Reporting Manager', 'Finance Controller (in-depth check)', 'AGM Accounts', 'Finance Controller (issue)'];
export function travelRoute(needs) {
  return needs?.own ? ['Reporting Manager', 'HOD'] : ['Reporting Manager'];
}
