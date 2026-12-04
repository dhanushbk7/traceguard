import { test } from 'node:test';
import assert from 'node:assert/strict';

import { TraceGraph } from '../src/engine/graph.js';
import { safetyImpact, testsForControl } from '../src/engine/impact.js';
import { DEMO_ITEMS, DEMO_LINKS } from '../src/demo/bolusData.js';

const graph = (changes = {}) =>
  new TraceGraph(
    DEMO_ITEMS.map((i) => ({ key: i.ref, ...i, props: { ...i.props, ...changes[i.ref] } })),
    DEMO_LINKS,
  );

test('work item BOLUS-142 touches RC-12 / H-4 and RC-12 is not verified on 2.3.0', () => {
  const impact = safetyImpact(graph(), 'BOLUS-142');
  assert.equal(impact.touchesSafety, true);
  assert.equal(impact.version, '2.3.0');
  const [change] = impact.changes;
  assert.equal(change.requirement.key, 'SRS-031');
  assert.deepEqual(change.hazards.map((h) => h.key), ['H-4']);
  assert.equal(change.controls[0].control.key, 'RC-12');
  assert.equal(change.controls[0].verified, false);
  assert.deepEqual(change.controls[0].tests.map((t) => t.key), ['TC-207']);
});

test('after TC-207 passes on 2.3.0 the control shows as verified', () => {
  const impact = safetyImpact(graph({ 'TC-207': { lastRun: { version: '2.3.0', result: 'pass' } } }), 'BOLUS-142');
  assert.equal(impact.changes[0].controls[0].verified, true);
});

test('a work item without safety links (dark mode) does not touch safety', () => {
  const impact = safetyImpact(graph(), 'BOLUS-147');
  assert.equal(impact.touchesSafety, false);
});

test('risk control RC-14 is verified through its requirements’ test', () => {
  assert.deepEqual(testsForControl(graph(), 'RC-14').map((t) => t.key), ['TC-140']);
});

test('risk control RC-12 lists its status for 2.3.0', () => {
  const impact = safetyImpact(graph(), 'RC-12');
  assert.deepEqual(impact.status.map((s) => [s.version, s.verified]), [['2.3.0', false]]);
});

test('tests and requirements in a safety chain are safety-relevant; dark mode is not', () => {
  const g = graph();
  assert.equal(safetyImpact(g, 'TC-207').touchesSafety, true); // verifies RC-12
  assert.equal(safetyImpact(g, 'SRS-031').touchesSafety, true); // realizes RC-12
  assert.equal(safetyImpact(g, 'H-4').touchesSafety, true);
  assert.equal(safetyImpact(g, 'TC-170').touchesSafety, false); // dark mode visual checks
  assert.equal(safetyImpact(g, 'SRS-060').touchesSafety, false);
});

test('unknown key returns null', () => {
  assert.equal(safetyImpact(graph(), 'NOPE-1'), null);
});
