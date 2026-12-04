// Tests for the Rovo action handlers against a fake Jira site held in memory.
// The backend Jira client (src/backend/jiraApp.js) is replaced with `fakeJira` via module mocking.
import { test, mock, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { DEMO_ITEMS, DEMO_LINKS } from '../src/demo/bolusData.js';
import { LINK_TYPES } from '../src/jira/schema.js';

// ---- fake site --------------------------------------------------------------------------------
let site;

function buildSite() {
  const issues = new Map();
  for (const item of DEMO_ITEMS) {
    const { owner, ...rest } = item.props ?? {};
    const property =
      item.role === 'work-item'
        ? { role: 'work-item', ...rest }
        : { role: item.role, ref: item.ref, ...rest, ...(owner ? { ownerAccountId: 'owner-1' } : {}) };
    issues.set(item.ref, {
      key: item.ref,
      fields: {
        summary: item.summary,
        fixVersions: (item.fixVersions ?? []).map((name) => ({ name })),
        issuelinks: [],
      },
      properties: { traceguard: property },
    });
  }
  for (const { from, to, kind } of DEMO_LINKS) {
    const type = { name: LINK_TYPES.find((t) => t.kind === kind).name };
    issues.get(from).fields.issuelinks.push({ type, outwardIssue: { key: to } });
  }
  return {
    issues,
    comments: [],
    allowed: new Set(['alice']), // accounts with permission on the project
    project: {
      id: '10001',
      key: 'BOLUS',
      versions: [
        { name: '2.2.1', released: true },
        { name: '2.3.0', released: false },
      ],
    },
  };
}

async function fakeJira(method, path, body, { allow404 = false } = {}) {
  if (method === 'GET' && path === '/rest/api/3/project/BOLUS') return site.project;
  if (method === 'GET' && path.startsWith('/rest/api/3/project/')) {
    if (allow404) return null;
    throw new Error('404');
  }
  if (path === '/rest/api/3/permissions/check') {
    const ok = site.allowed.has(body.accountId);
    return {
      projectPermissions: body.projectPermissions[0].permissions.map((permission) => ({
        permission,
        projects: ok ? [10001] : [],
      })),
    };
  }
  if (path === '/rest/api/3/search/jql') return { issues: [...site.issues.values()] };
  const comment = path.match(/^\/rest\/api\/3\/issue\/([^/]+)\/comment$/);
  if (comment && method === 'POST') {
    site.comments.push({ issue: comment[1], body: body.body });
    return { id: String(site.comments.length) };
  }
  const prop = path.match(/^\/rest\/api\/3\/issue\/([^/]+)\/properties\/traceguard$/);
  if (prop) {
    const issue = site.issues.get(prop[1]);
    if (method === 'GET') return issue ? { key: 'traceguard', value: issue.properties.traceguard } : null;
    if (method === 'PUT') {
      issue.properties.traceguard = body;
      return null;
    }
  }
  throw new Error(`fakeJira: unexpected ${method} ${path}`);
}

mock.module('../src/backend/jiraApp.js', { namedExports: { jira: fakeJira } });
const { assessRelease, getTrace, findGapsAction, recordImpactAssessment } = await import(
  '../src/backend/actions.js'
);

const ctx = (accountId = 'alice') => ({ principal: { accountId } });

beforeEach(() => {
  site = buildSite();
});

// ---- tests ------------------------------------------------------------------------------------

test('assess-release defaults to the next unreleased version and reports the RC-12 block', async () => {
  const out = await assessRelease({}, ctx());
  assert.equal(out.version, '2.3.0');
  assert.equal(out.verdict, 'NOT SAFE TO SHIP');
  const g1 = out.findings.find((f) => f.rule === 'G1');
  assert.equal(g1.level, 'blocks release');
  assert.equal(g1.chain, 'BOLUS-142 → SRS-031 → RC-12 → H-4 → TC-207');
});

test('assess-release uses the project of the issue the user is viewing', async () => {
  const out = await assessRelease({ context: { jira: { projectKey: 'BOLUS', issueKey: 'BOLUS-142' } } }, ctx());
  assert.equal(out.project, 'BOLUS');
});

test('assess-release rejects an unknown version with the list of real ones', async () => {
  const out = await assessRelease({ version: '9.0' }, ctx());
  assert.match(out.error, /Versions: 2\.2\.1, 2\.3\.0/);
});

test('a user without project permission gets an error, not data', async () => {
  const out = await assessRelease({}, ctx('mallory'));
  assert.match(out.error, /permission/);
  assert.equal(out.findings, undefined);
});

test('a missing caller identity is refused', async () => {
  const out = await assessRelease({}, {});
  assert.match(out.error, /identify/);
});

test('invalid keys are refused before any Jira call', async () => {
  assert.match((await getTrace({ issueKey: 'bolus 42; drop' }, ctx())).error, /not a valid Jira issue key/);
  assert.match((await assessRelease({ project: '../x' }, ctx())).error, /not a valid Jira project key/);
});

test('get-trace on the rounding story shows RC-12 not verified on 2.3.0', async () => {
  const out = await getTrace({ issueKey: 'BOLUS-142' }, ctx());
  assert.equal(out.touchesPatientSafety, true);
  assert.equal(out.fixVersion, '2.3.0');
  assert.equal(out.hasImpactAssessment, false);
  const control = out.changes[0].riskControls[0];
  assert.equal(control.control.id, 'RC-12');
  assert.equal(control.verifiedOnFixVersion, false);
});

test('get-trace on a risk control lists links with Jira wording', async () => {
  const out = await getTrace({ issueKey: 'RC-12' }, ctx());
  const relations = out.links.map((l) => `${l.relation} ${l.item.id}`);
  assert.ok(relations.includes('mitigates H-4'));
  assert.ok(relations.includes('is realized by SRS-031'));
});

test('find-gaps reports the requirements without a user need', async () => {
  const out = await findGapsAction({}, ctx());
  assert.deepEqual(out.requirementsWithoutSource.map((r) => r.id).sort(), ['SRS-018', 'SRS-060', 'SRS-061']);
  assert.equal(out.hazardsWithoutControl.length, 0);
});

test('record-impact-assessment writes a comment, sets the property and clears G5', async () => {
  const assessment =
    'Change: rounding step 0.1 U → 0.05 U.\nAffected: SRS-031, RC-12, hazard H-4.\n\nRe-run TC-207 on 2.3.0 before release.';
  const out = await recordImpactAssessment({ issueKey: 'BOLUS-142', assessment }, ctx());
  assert.equal(out.recorded, true);
  assert.equal(site.comments.length, 1);
  assert.equal(site.issues.get('BOLUS-142').properties.traceguard.impactAssessment.approvedBy, 'alice');
  // G5 is gone; G1 (TC-207 not re-run) still blocks: the agent cannot clear it.
  assert.deepEqual(out.releaseAfterRecording.findings.map((f) => f.rule), ['G1']);
  // The comment says who approved it.
  const footer = site.comments[0].body.content.at(-1).content;
  assert.ok(footer.some((n) => n.type === 'mention' && n.attrs.id === 'alice'));
});

test('record-impact-assessment refuses too-short text and non-work-items', async () => {
  assert.match((await recordImpactAssessment({ issueKey: 'BOLUS-142', assessment: 'ok' }, ctx())).error, /too short/);
  const text = 'x'.repeat(50);
  assert.match((await recordImpactAssessment({ issueKey: 'RC-12', assessment: text }, ctx())).error, /belong on the story/);
  assert.equal(site.comments.length, 0);
});
