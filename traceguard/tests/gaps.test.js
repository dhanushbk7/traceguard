import { test } from 'node:test';
import assert from 'node:assert/strict';

import { TraceGraph } from '../src/engine/graph.js';
import { findGaps } from '../src/engine/gaps.js';
import { DEMO_ITEMS, DEMO_LINKS } from '../src/demo/bolusData.js';

const demo = () =>
  new TraceGraph(
    DEMO_ITEMS.map((i) => ({
      key: i.ref,
      ...i,
      props: { ...i.props, ...(i.props?.owner ? { ownerAccountId: 'u1' } : {}) },
    })),
    DEMO_LINKS,
  );

const keys = (list) => list.map((x) => x.key).sort();

test('demo data: every hazard has a control and every control is built and tested', () => {
  const gaps = findGaps(demo());
  assert.deepEqual(keys(gaps.hazardsWithoutControl), []);
  assert.deepEqual(keys(gaps.controlsWithoutRequirement), []);
  assert.deepEqual(keys(gaps.controlsWithoutTest), []);
  assert.deepEqual(keys(gaps.controlsWithoutOwner), []);
  assert.deepEqual(keys(gaps.failingTests), []);
});

test('demo data: three requirements trace to no user need', () => {
  // Unit display, dark mode and locale formats have no "derives" link in the demo data.
  assert.deepEqual(keys(findGaps(demo()).requirementsWithoutSource), ['SRS-018', 'SRS-060', 'SRS-061']);
});

test('gaps are found in a small broken graph', () => {
  const g = new TraceGraph(
    [
      { key: 'H1', role: 'hazard', summary: 'h' },
      { key: 'C1', role: 'risk-control', summary: 'c' },
      { key: 'R1', role: 'requirement', summary: 'r' },
      { key: 'T1', role: 'test', summary: 't', props: { lastRun: { version: '1', result: 'fail' } } },
    ],
    [{ from: 'T1', kind: 'verifies', to: 'R1' }],
  );
  const gaps = findGaps(g);
  assert.deepEqual(keys(gaps.hazardsWithoutControl), ['H1']);
  assert.deepEqual(keys(gaps.controlsWithoutRequirement), ['C1']);
  assert.deepEqual(keys(gaps.controlsWithoutTest), ['C1']);
  assert.deepEqual(keys(gaps.controlsWithoutOwner), ['C1']);
  assert.deepEqual(keys(gaps.requirementsWithoutTest), []);
  assert.deepEqual(keys(gaps.failingTests), ['T1']);
});
