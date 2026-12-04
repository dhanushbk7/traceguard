// Tests for the Jira → engine adapter, using hand-built JSON shaped like Jira's search response.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { issueToItem, issueToEdges, issuesToGraphInput } from '../src/jira/adapter.js';
import { LINK_TYPES } from '../src/jira/schema.js';
import { TraceGraph } from '../src/engine/graph.js';
import { evaluateRelease } from '../src/engine/gate.js';
import { DEMO_ITEMS, DEMO_LINKS } from '../src/demo/bolusData.js';

const linkType = (kind) => {
  const t = LINK_TYPES.find((l) => l.kind === kind);
  return { name: t.name, inward: t.inward, outward: t.outward };
};

/**
 * Build fake Jira issues from the demo data, the way Jira would return them:
 * every link shows up on BOTH issues (outward on one, inward on the other).
 */
function fakeJiraIssues() {
  const issues = new Map();
  for (const item of DEMO_ITEMS) {
    const { owner, ...rest } = item.props ?? {};
    const property =
      item.role === 'work-item'
        ? Object.keys(rest).length ? { role: 'work-item', ...rest } : undefined // plain stories have no property
        : { role: item.role, ref: item.ref, ...rest, ...(owner ? { ownerAccountId: 'u1' } : {}) };
    issues.set(item.ref, {
      key: item.ref,
      fields: {
        summary: item.summary,
        status: { name: 'To Do', statusCategory: { key: 'new' } },
        issuetype: { name: item.role === 'work-item' ? 'Story' : 'Task' },
        fixVersions: (item.fixVersions ?? []).map((name) => ({ name })),
        issuelinks: [],
      },
      properties: property ? { traceguard: property } : {},
    });
  }
  for (const { from, to, kind } of DEMO_LINKS) {
    issues.get(from).fields.issuelinks.push({ type: linkType(kind), outwardIssue: { key: to } });
    issues.get(to).fields.issuelinks.push({ type: linkType(kind), inwardIssue: { key: from } });
  }
  return [...issues.values()];
}

test('issueToItem reads role and props from the traceguard property', () => {
  const item = issueToItem({
    key: 'BOLUS-17',
    fields: { summary: '[SRS-031] Round down', fixVersions: [{ name: '2.3.0' }], status: { name: 'Done' } },
    properties: { traceguard: { role: 'requirement', ref: 'SRS-031', safetyClass: 'C' } },
  });
  assert.equal(item.role, 'requirement');
  assert.equal(item.ref, 'SRS-031');
  assert.deepEqual(item.props, { safetyClass: 'C' });
  assert.deepEqual(item.fixVersions, ['2.3.0']);
});

test('an issue without the property is a work item', () => {
  const item = issueToItem({ key: 'BOLUS-99', fields: { summary: 'Story' } });
  assert.equal(item.role, 'work-item');
  assert.deepEqual(item.props, {});
});

test('only outward TraceGuard links become edges; other link types are ignored', () => {
  const edges = issueToEdges({
    key: 'A',
    fields: {
      issuelinks: [
        { type: { name: 'TG Realizes' }, outwardIssue: { key: 'B' } },
        { type: { name: 'TG Realizes' }, inwardIssue: { key: 'C' } }, // counted on C's side instead
        { type: { name: 'Blocks' }, outwardIssue: { key: 'D' } },
      ],
    },
  });
  assert.deepEqual(edges, [{ from: 'A', to: 'B', kind: 'realizes' }]);
});

test('each link is counted once even though Jira lists it on both issues', () => {
  const { edges } = issuesToGraphInput(fakeJiraIssues());
  assert.equal(edges.length, DEMO_LINKS.length);
});

test('end to end: fake Jira data gives the same red verdict as the engine tests', () => {
  const { items, edges } = issuesToGraphInput(fakeJiraIssues());
  const result = evaluateRelease(new TraceGraph(items, edges), '2.3.0');
  assert.equal(result.status, 'red');
  assert.deepEqual(result.findings.map((f) => f.rule).sort(), ['G1', 'G5']);
});
