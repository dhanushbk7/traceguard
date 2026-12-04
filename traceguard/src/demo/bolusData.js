/**
 * Demo dataset: "Bolus Calculator", a FICTIONAL mobile app that suggests insulin doses.
 * All content is synthetic. It is not medical advice and not a real product.
 *
 * Each item has a `ref` (e.g. 'SRS-031'). When the demo loader creates Jira issues it puts the
 * ref in the summary ("[SRS-031] ...") and maps refs to real issue keys (e.g. BOLUS-17).
 * The unit tests use the refs directly as keys.
 *
 * The data is seeded so that release 2.3.0 starts RED for exactly one reason:
 *   BOLUS-142 changes dose rounding (SRS-031), which builds risk control RC-12 for hazard H-4
 *   (insulin overdose), and RC-12's test TC-207 last passed on 2.2.1, not 2.3.0.
 * plus one AMBER warning: BOLUS-142 has no change-impact assessment yet.
 *
 * `owner: 'installer'` means "set the owner to the person who loads the demo data".
 */

export const DEMO_PROJECT = { key: 'BOLUS', name: 'Bolus Calculator (demo)' };
export const DEMO_VERSIONS = [
  { name: '2.2.1', released: true },
  { name: '2.3.0', released: false },
];

const userNeeds = [
  ['UN-1', 'Suggest a safe bolus dose from carbs and current glucose'],
  ['UN-2', 'Warn the user about dangerous glucose levels'],
  ['UN-3', 'Keep a reliable history of doses'],
].map(([ref, summary]) => ({ ref, role: 'user-need', summary }));

const hazards = [
  ['H-1', 'Missed low-glucose warning', 'catastrophic', 'remote'],
  ['H-2', 'Insulin underdose leads to hyperglycaemia', 'serious', 'occasional'],
  ['H-3', 'Dose calculated from a stale glucose reading', 'serious', 'occasional'],
  ['H-4', 'Insulin overdose leads to hypoglycaemia', 'catastrophic', 'remote'],
  ['H-5', 'Glucose unit confusion (mg/dL vs mmol/L)', 'serious', 'remote'],
  ['H-6', 'Dose history lost or corrupted', 'minor', 'occasional'],
].map(([ref, summary, severity, probability]) => ({
  ref,
  role: 'hazard',
  summary,
  props: { severity, probability },
}));

const riskControls = [
  ['RC-03', 'Reject glucose readings older than 15 minutes'],
  ['RC-05', 'Show the unit next to every glucose value'],
  ['RC-07', 'Cap a single bolus at the user-configured maximum'],
  ['RC-09', 'Warn when the suggested dose is 0 U but glucose is above 250 mg/dL'],
  ['RC-12', 'Round the suggested dose down, never up'],
  ['RC-14', 'Low-glucose alert below 70 mg/dL that cannot be disabled'],
  ['RC-15', 'Store dose history with a checksum and daily backup'],
].map(([ref, summary]) => ({ ref, role: 'risk-control', summary, props: { owner: 'installer' } }));

// [ref, summary, safety class (IEC 62304: A = no injury possible, C = death or serious injury possible)]
const requirements = [
  ['SRS-010', 'Calculate bolus as carbs ÷ carb ratio + glucose correction', 'C'],
  ['SRS-012', 'Use only glucose readings at most 15 minutes old', 'C'],
  ['SRS-018', 'Display the unit next to every glucose value', 'B'],
  ['SRS-022', 'Enforce the maximum single bolus', 'C'],
  ['SRS-031', 'Round the suggested dose down to the pen/pump increment', 'C'],
  ['SRS-035', 'Show a warning for a 0 U suggestion when glucose is high', 'B'],
  ['SRS-040', 'Raise a low-glucose alert below 70 mg/dL', 'C'],
  ['SRS-044', 'Low-glucose alert cannot be muted below 55 mg/dL', 'C'],
  ['SRS-050', 'Save dose history with a checksum', 'B'],
  ['SRS-052', 'Export dose history as CSV', 'A'],
  ['SRS-060', 'Support dark mode', 'A'],
  ['SRS-061', 'Format numbers using the device locale', 'B'],
].map(([ref, summary, safetyClass]) => ({
  ref,
  role: 'requirement',
  summary,
  props: { safetyClass },
}));

// [ref, summary, last run version, last run result, last run date]
const tests = [
  ['TC-101', 'Bolus formula table tests', '2.3.0', 'pass', '2026-12-01'],
  ['TC-112', 'Stale reading rejection tests', '2.2.1', 'pass', '2026-10-14'],
  ['TC-118', 'Unit display tests', '2.2.1', 'pass', '2026-10-14'],
  ['TC-122', 'Maximum bolus cap tests', '2.3.0', 'pass', '2026-12-02'],
  ['TC-135', 'Zero-dose high-glucose warning tests', '2.2.1', 'pass', '2026-10-14'],
  ['TC-140', 'Low-glucose alert tests', '2.2.1', 'pass', '2026-10-14'],
  ['TC-150', 'History checksum tests', '2.2.1', 'pass', '2026-10-14'],
  ['TC-152', 'CSV export tests', '2.3.0', 'pass', '2026-12-02'],
  ['TC-170', 'Dark mode visual checks', '2.3.0', 'pass', '2026-12-02'],
  ['TC-161', 'Locale number format tests', '2.3.0', 'pass', '2026-12-02'],
  ['TC-207', 'Dose rounding boundary tests', '2.2.1', 'pass', '2026-10-14'],
].map(([ref, summary, version, result, date]) => ({
  ref,
  role: 'test',
  summary,
  props: { lastRun: { version, result, date } },
}));

// Work items keep their human-readable refs too; the loader creates them as Jira stories/bugs.
const workItems = [
  ['BOLUS-120', 'Fix crash when the carb field is empty', '2.2.1', {}],
  ['BOLUS-138', 'Raise default maximum bolus to 25 U', '2.3.0', { impactAssessmentPageId: 'seeded' }],
  ['BOLUS-142', 'Change dose rounding from 0.1 U to 0.05 U steps', '2.3.0', {}],
  ['BOLUS-145', 'Add CSV export of dose history', '2.3.0', {}],
  ['BOLUS-147', 'Dark mode', '2.3.0', {}],
  ['BOLUS-149', 'Localised number formats', '2.3.0', {}],
].map(([ref, summary, version, props]) => ({
  ref,
  role: 'work-item',
  summary,
  fixVersions: [version],
  props,
}));

export const DEMO_ITEMS = [
  ...userNeeds,
  ...hazards,
  ...riskControls,
  ...requirements,
  ...tests,
  ...workItems,
];

// Short helper so the link table below stays readable.
const link = (from, kind, to) => ({ from, kind, to });

export const DEMO_LINKS = [
  // requirement → user need
  link('SRS-010', 'derives', 'UN-1'),
  link('SRS-012', 'derives', 'UN-1'),
  link('SRS-022', 'derives', 'UN-1'),
  link('SRS-031', 'derives', 'UN-1'),
  link('SRS-035', 'derives', 'UN-1'),
  link('SRS-040', 'derives', 'UN-2'),
  link('SRS-044', 'derives', 'UN-2'),
  link('SRS-050', 'derives', 'UN-3'),
  link('SRS-052', 'derives', 'UN-3'),

  // requirement → hazard it can cause if wrong
  link('SRS-010', 'risk', 'H-2'),
  link('SRS-010', 'risk', 'H-4'),
  link('SRS-012', 'risk', 'H-3'),
  link('SRS-031', 'risk', 'H-4'),
  link('SRS-040', 'risk', 'H-1'),
  link('SRS-061', 'risk', 'H-5'),

  // risk control → hazard
  link('RC-03', 'mitigates', 'H-3'),
  link('RC-03', 'mitigates', 'H-4'),
  link('RC-05', 'mitigates', 'H-5'),
  link('RC-07', 'mitigates', 'H-4'),
  link('RC-09', 'mitigates', 'H-2'),
  link('RC-12', 'mitigates', 'H-4'),
  link('RC-14', 'mitigates', 'H-1'),
  link('RC-15', 'mitigates', 'H-6'),

  // requirement → risk control it builds
  link('SRS-012', 'realizes', 'RC-03'),
  link('SRS-018', 'realizes', 'RC-05'),
  link('SRS-022', 'realizes', 'RC-07'),
  link('SRS-035', 'realizes', 'RC-09'),
  link('SRS-031', 'realizes', 'RC-12'),
  link('SRS-040', 'realizes', 'RC-14'),
  link('SRS-044', 'realizes', 'RC-14'),
  link('SRS-050', 'realizes', 'RC-15'),

  // test → requirement / risk control
  link('TC-101', 'verifies', 'SRS-010'),
  link('TC-112', 'verifies', 'SRS-012'),
  link('TC-118', 'verifies', 'SRS-018'),
  link('TC-122', 'verifies', 'SRS-022'),
  link('TC-135', 'verifies', 'SRS-035'),
  link('TC-140', 'verifies', 'SRS-040'),
  link('TC-140', 'verifies', 'SRS-044'),
  link('TC-150', 'verifies', 'SRS-050'),
  link('TC-152', 'verifies', 'SRS-052'),
  link('TC-170', 'verifies', 'SRS-060'),
  link('TC-161', 'verifies', 'SRS-061'),
  link('TC-207', 'verifies', 'SRS-031'),
  link('TC-207', 'verifies', 'RC-12'),

  // work item → requirement it changes
  link('BOLUS-120', 'implements', 'SRS-010'),
  link('BOLUS-138', 'implements', 'SRS-022'),
  link('BOLUS-142', 'implements', 'SRS-031'),
  link('BOLUS-145', 'implements', 'SRS-052'),
  link('BOLUS-147', 'implements', 'SRS-060'),
  link('BOLUS-149', 'implements', 'SRS-061'),
];
