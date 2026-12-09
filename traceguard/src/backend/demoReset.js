/**
 * Backend part of "Reset demo": removes the change-impact assessment comments that TraceGuard itself
 * wrote in the demo project.
 *
 * Why a backend function: the comments are authored by the app, and Jira usually lets people delete
 * only their own comments. The app may delete comments it wrote, so this runs as the app.
 *
 * Safety:
 *  - the caller must be allowed to browse, comment and edit in the demo project (checked first);
 *  - only the demo project BOLUS, only issues labelled `traceguard`;
 *  - only comments whose author is an app AND whose text starts with TraceGuard's own heading.
 *
 * Calls: one search + one comment list per demo work item + one delete per matching comment.
 */
import ResolverModule from '@forge/resolver';
import { jira } from './jiraApp.js';
import { ActionError, assertCanEdit } from './service.js';
import { DEMO_PROJECT } from '../demo/bolusData.js';

export const ASSESSMENT_HEADING = 'Change-impact assessment (TraceGuard)';

/** True if a comment was written by an app and starts with TraceGuard's assessment heading. */
export function isTraceGuardAssessment(comment) {
  if (comment?.author?.accountType !== 'app') return false;
  const first = comment?.body?.content?.[0];
  const text = (first?.content ?? []).map((n) => n.text ?? '').join('');
  return first?.type === 'heading' && text.startsWith(ASSESSMENT_HEADING);
}

export async function deleteAssessmentComments(accountId) {
  const project = await jira('GET', `/rest/api/3/project/${DEMO_PROJECT.key}`, undefined, { allow404: true });
  if (!project) return { deleted: 0 };
  await assertCanEdit(accountId, project);

  const found = await jira('POST', '/rest/api/3/search/jql', {
    jql: `project = ${DEMO_PROJECT.key} AND labels = traceguard AND labels = tg-work-item`,
    fields: ['summary'],
    maxResults: 100,
  });

  let deleted = 0;
  for (const issue of found.issues ?? []) {
    const list = await jira('GET', `/rest/api/3/issue/${issue.key}/comment?maxResults=100`);
    for (const comment of list.comments ?? []) {
      if (!isTraceGuardAssessment(comment)) continue;
      await jira('DELETE', `/rest/api/3/issue/${issue.key}/comment/${comment.id}`);
      deleted++;
    }
  }
  return { deleted };
}

// @forge/resolver is a CommonJS package: Forge's bundler gives the class directly, plain Node (tests)
// wraps it as `.default`. Accept both.
const Resolver = ResolverModule.default ?? ResolverModule;
const resolver = new Resolver();

resolver.define('deleteAssessmentComments', async ({ context }) => {
  try {
    const accountId = context?.accountId;
    if (!accountId) throw new ActionError('Could not identify the user.');
    return await deleteAssessmentComments(accountId);
  } catch (e) {
    if (e instanceof ActionError) return { error: e.message };
    console.error(e);
    return { error: 'Could not remove the demo assessment comments.' };
  }
});

export const handler = resolver.getDefinitions();
