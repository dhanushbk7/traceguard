// Runs the demo loader against a tiny fake Jira that records every request.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { setup, createIssues, createLinks, issueBody } from '../src/demo/loader.js';
import { DEMO_ITEMS, DEMO_LINKS } from '../src/demo/bolusData.js';
import { LINK_TYPES } from '../src/jira/schema.js';

function fakeJira() {
  const calls = [];
  let created = 0;
  let projectExists = false;
  const jira = async (method, path, body, options = {}) => {
    calls.push({ method, path, body });
    if (path === '/rest/api/3/myself') return { accountId: 'me-123' };
    if (path === '/rest/api/3/issueLinkType' && method === 'GET') {
      return { issueLinkTypes: [{ name: 'Blocks' }, { name: 'TG Derives' }] };
    }
    if (path === '/rest/api/3/project/BOLUS') {
      if (!projectExists) {
        if (options.allow404) return null;
        throw new Error('404');
      }
      return { id: '10001', versions: [], issueTypes: [{ name: 'Task' }, { name: 'Story' }, { name: 'Sub-task', subtask: true }] };
    }
    if (path === '/rest/api/3/project' && method === 'POST') {
      projectExists = true;
      return { id: '10001' };
    }
    if (path === '/rest/api/3/issue/bulk') {
      return { issues: body.issueUpdates.map(() => ({ key: `BOLUS-${++created}` })), errors: [] };
    }
    return {};
  };
  return { jira, calls };
}

test('setup creates missing link types, the project and both versions', async () => {
  const { jira, calls } = fakeJira();
  const ctx = await setup(jira);
  const posts = (path) => calls.filter((c) => c.method === 'POST' && c.path === path);

  assert.equal(posts('/rest/api/3/issueLinkType').length, LINK_TYPES.length - 1); // 'TG Derives' existed
  assert.equal(posts('/rest/api/3/project').length, 1);
  assert.equal(posts('/rest/api/3/version').length, 2);
  assert.deepEqual(
    { accountId: ctx.accountId, controlType: ctx.controlType, workType: ctx.workType },
    { accountId: 'me-123', controlType: 'Task', workType: 'Story' },
  );
});

test('createIssues maps every ref to a key, then createLinks creates every link', async () => {
  const { jira, calls } = fakeJira();
  const ctx = await setup(jira);
  const { refToKey } = await createIssues(jira, ctx);
  assert.equal(Object.keys(refToKey).length, DEMO_ITEMS.length);

  let last;
  await createLinks(jira, refToKey, (done, total) => (last = [done, total]));
  assert.deepEqual(last, [DEMO_LINKS.length, DEMO_LINKS.length]);
  assert.equal(calls.filter((c) => c.path === '/rest/api/3/issueLink').length, DEMO_LINKS.length);
});

test('resetDemo restores changed test runs and removes recorded assessments only', async () => {
  const { resetDemo, seedProperty } = await import('../src/demo/loader.js');
  // A fake BOLUS project: every demo item at its seed value, then two changes made during a demo.
  const issues = DEMO_ITEMS.map((item, i) => ({
    key: `BOLUS-${i + 1}`,
    fields: { summary: item.role === 'work-item' ? item.summary : `[${item.ref}] ${item.summary}` },
    properties: { traceguard: seedProperty(item, 'me-123') },
  }));
  const tc207 = issues.find((i) => i.properties.traceguard.ref === 'TC-207');
  tc207.properties.traceguard = { ...tc207.properties.traceguard, lastRun: { version: '2.3.0', result: 'pass', date: '2026-12-05' } };
  const story = issues.find((i) => i.fields.summary.startsWith('Change dose rounding'));
  story.properties.traceguard = { role: 'work-item', impactAssessment: { commentId: '9' } };
  issues.push({ key: 'BOLUS-999', fields: { summary: 'Someone else’s story' }, properties: {} });

  const puts = [];
  const jira = async (method, path, body) => {
    if (path === '/rest/api/3/myself') return { accountId: 'me-123' };
    if (path === '/rest/api/3/search/jql') return { issues };
    if (method === 'PUT') return puts.push({ path, body }), null;
    throw new Error(`unexpected ${method} ${path}`);
  };

  const result = await resetDemo(jira);
  assert.deepEqual(result, { checked: issues.length, restored: 2 });
  const byPath = Object.fromEntries(puts.map((p) => [p.path, p.body]));
  assert.deepEqual(byPath[`/rest/api/3/issue/${tc207.key}/properties/traceguard`].lastRun, {
    version: '2.2.1',
    result: 'pass',
    date: '2026-10-14',
  });
  assert.deepEqual(byPath[`/rest/api/3/issue/${story.key}/properties/traceguard`], { role: 'work-item' });
});

test('issueBody: ref prefix, labels, owner set to the installer, property attached', () => {
  const rc = DEMO_ITEMS.find((i) => i.ref === 'RC-12');
  const body = issueBody(rc, { projectKey: 'BOLUS', accountId: 'me-123', controlType: 'Task', workType: 'Story' });
  assert.equal(body.fields.summary, '[RC-12] Round the suggested dose down, never up');
  assert.deepEqual(body.fields.labels, ['traceguard', 'tg-risk-control']);
  assert.deepEqual(body.properties[0].value, { role: 'risk-control', ref: 'RC-12', ownerAccountId: 'me-123' });

  const story = DEMO_ITEMS.find((i) => i.ref === 'BOLUS-142');
  const storyBody = issueBody(story, { projectKey: 'BOLUS', accountId: 'x', controlType: 'Task', workType: 'Story' });
  assert.equal(storyBody.fields.issuetype.name, 'Story');
  assert.deepEqual(storyBody.fields.fixVersions, [{ name: '2.3.0' }]);
  assert.equal(storyBody.properties[0].value.ref, undefined);
});
