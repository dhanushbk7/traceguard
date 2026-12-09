// Tests for removing TraceGuard's own assessment comments during "Reset demo".
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';

const heading = (text) => ({ type: 'doc', content: [{ type: 'heading', content: [{ type: 'text', text }] }] });
let calls;
let allowed;
const comments = {
  'BOLUS-42': [
    { id: '1', author: { accountType: 'app' }, body: heading('Change-impact assessment (TraceGuard)') },
    { id: '2', author: { accountType: 'atlassian' }, body: heading('Change-impact assessment (TraceGuard)') }, // a person's copy
    { id: '3', author: { accountType: 'app' }, body: heading('Some other app note') },
  ],
  'BOLUS-41': [],
};

async function fakeJira(method, path, body) {
  calls.push(`${method} ${path}`);
  if (path === '/rest/api/3/project/BOLUS') return { id: '10000', key: 'BOLUS' };
  if (path === '/rest/api/3/permissions/check') {
    return {
      projectPermissions: body.projectPermissions[0].permissions.map((permission) => ({
        permission,
        projects: allowed ? [10000] : [],
      })),
    };
  }
  if (path === '/rest/api/3/search/jql') return { issues: [{ key: 'BOLUS-42' }, { key: 'BOLUS-41' }] };
  const list = path.match(/^\/rest\/api\/3\/issue\/([^/]+)\/comment\?/);
  if (list) return { comments: comments[list[1]] };
  if (method === 'DELETE') return null;
  throw new Error(`unexpected ${method} ${path}`);
}

mock.module('../src/backend/jiraApp.js', { namedExports: { jira: fakeJira } });
const { deleteAssessmentComments, isTraceGuardAssessment } = await import('../src/backend/demoReset.js');

test('only app-written comments with the TraceGuard heading count as assessments', () => {
  assert.equal(isTraceGuardAssessment(comments['BOLUS-42'][0]), true);
  assert.equal(isTraceGuardAssessment(comments['BOLUS-42'][1]), false);
  assert.equal(isTraceGuardAssessment(comments['BOLUS-42'][2]), false);
});

test('deletes only TraceGuard assessment comments, after the permission check', async () => {
  calls = [];
  allowed = true;
  const out = await deleteAssessmentComments('alice');
  assert.deepEqual(out, { deleted: 1 });
  assert.deepEqual(calls.filter((c) => c.startsWith('DELETE')), ['DELETE /rest/api/3/issue/BOLUS-42/comment/1']);
  assert.ok(calls.indexOf('POST /rest/api/3/permissions/check') < calls.indexOf('POST /rest/api/3/search/jql'));
});

test('a user without edit permission deletes nothing', async () => {
  calls = [];
  allowed = false;
  await assert.rejects(() => deleteAssessmentComments('mallory'), /permission/);
  assert.equal(calls.some((c) => c.startsWith('DELETE')), false);
});
