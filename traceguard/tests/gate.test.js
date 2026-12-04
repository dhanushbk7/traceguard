// Unit tests for the trace engine and release gate. Run with: npm test
// Uses Node's built-in test runner, so no extra dependencies are needed.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { TraceGraph } from '../src/engine/graph.js';
import { evaluateRelease, releaseScope } from '../src/engine/gate.js';
import { DEMO_ITEMS, DEMO_LINKS } from '../src/demo/bolusData.js';

// Build a graph from the demo data, using refs as keys. `changes` lets a test patch item props.
function demoGraph(changes = {}) {
  const items = DEMO_ITEMS.map((item) => ({
    key: item.ref,
    ...item,
    props: { ...item.props, ...(item.props?.owner ? { ownerAccountId: 'u1' } : {}), ...changes[item.ref] },
  }));
  return new TraceGraph(items, DEMO_LINKS);
}

const rules = (result) => result.findings.map((f) => `${f.rule}:${f.level}`).sort();

test('release scope of 2.3.0 follows work item → requirement → control → hazard', () => {
  const scope = releaseScope(demoGraph(), '2.3.0');
  assert.deepEqual(scope.workItems.sort(), ['BOLUS-138', 'BOLUS-142', 'BOLUS-145', 'BOLUS-147', 'BOLUS-149']);
  assert.ok(scope.requirements.includes('SRS-031'));
  assert.deepEqual(scope.controls.sort(), ['RC-07', 'RC-12']);
  assert.ok(scope.hazards.includes('H-4'));
});

test('demo release 2.3.0 starts red: RC-12 changed but TC-207 last passed on 2.2.1', () => {
  const result = evaluateRelease(demoGraph(), '2.3.0');
  assert.equal(result.status, 'red');
  assert.deepEqual(rules(result), ['G1:red', 'G5:amber']);

  const g1 = result.findings.find((f) => f.rule === 'G1');
  // The explanation path must show the whole chain, so a human can check it.
  assert.deepEqual(g1.path, ['BOLUS-142', 'SRS-031', 'RC-12', 'H-4', 'TC-207']);
  assert.match(g1.message, /2\.2\.1/);
});

test('re-running TC-207 on 2.3.0 leaves only the missing impact assessment (amber)', () => {
  const graph = demoGraph({ 'TC-207': { lastRun: { version: '2.3.0', result: 'pass' } } });
  const result = evaluateRelease(graph, '2.3.0');
  assert.equal(result.status, 'amber');
  assert.deepEqual(rules(result), ['G5:amber']);
});

test('re-run test + impact assessment → green', () => {
  const graph = demoGraph({
    'TC-207': { lastRun: { version: '2.3.0', result: 'pass' } },
    'BOLUS-142': { impactAssessmentPageId: '123' },
  });
  assert.equal(evaluateRelease(graph, '2.3.0').status, 'green');
});

test('G3: an untested class C requirement is red, class A is amber', () => {
  const items = [
    { key: 'W1', role: 'work-item', summary: 'w', fixVersions: ['1.0'] },
    { key: 'R1', role: 'requirement', summary: 'r', props: { safetyClass: 'C' } },
    { key: 'R2', role: 'requirement', summary: 'r', props: { safetyClass: 'A' } },
  ];
  const links = [
    { from: 'W1', kind: 'implements', to: 'R1' },
    { from: 'W1', kind: 'implements', to: 'R2' },
  ];
  const result = evaluateRelease(new TraceGraph(items, links), '1.0');
  assert.deepEqual(rules(result), ['G3:amber', 'G3:red']);
});

test('G2: a hazard in scope with no risk control is red', () => {
  const items = [
    { key: 'W1', role: 'work-item', summary: 'w', fixVersions: ['1.0'] },
    { key: 'R1', role: 'requirement', summary: 'r', props: { safetyClass: 'A' } },
    { key: 'T1', role: 'test', summary: 't', props: { lastRun: { version: '1.0', result: 'pass' } } },
    { key: 'H1', role: 'hazard', summary: 'h' },
  ];
  const links = [
    { from: 'W1', kind: 'implements', to: 'R1' },
    { from: 'T1', kind: 'verifies', to: 'R1' },
    { from: 'R1', kind: 'risk', to: 'H1' },
  ];
  assert.deepEqual(rules(evaluateRelease(new TraceGraph(items, links), '1.0')), ['G2:red']);
});

test('G4 and G6: a failing test is red, a changed control without owner is amber', () => {
  const graph = demoGraph({
    'TC-122': { lastRun: { version: '2.3.0', result: 'fail' } },
    'RC-07': { ownerAccountId: undefined },
  });
  const found = rules(evaluateRelease(graph, '2.3.0'));
  assert.ok(found.includes('G4:red'));
  assert.ok(found.includes('G6:amber'));
});

test('a version with no work items is green', () => {
  assert.equal(evaluateRelease(demoGraph(), '9.9.9').status, 'green');
});

test('unknown roles and edge kinds are rejected', () => {
  assert.throws(() => new TraceGraph([{ key: 'X', role: 'banana' }], []), /Unknown role/);
  assert.throws(
    () => new TraceGraph([{ key: 'X', role: 'test' }], [{ from: 'X', to: 'X', kind: 'likes' }]),
    /Unknown edge kind/,
  );
});
