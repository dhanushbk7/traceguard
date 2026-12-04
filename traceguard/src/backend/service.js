/**
 * Shared backend logic for the Rovo actions: input validation, permission checks, loading a
 * project's trace graph, and turning engine results into compact JSON for the agent.
 */
import { jira } from './jiraApp.js';
import { fetchProjectIssues } from '../jira/fetch.js';
import { issuesToGraphInput } from '../jira/adapter.js';
import { TraceGraph } from '../engine/graph.js';

const PROJECT_KEY = /^[A-Z][A-Z0-9_]{1,9}$/;
// Matches Jira keys (BOLUS-42) and TraceGuard ids (RC-12, SRS-031, H-4).
const ISSUE_KEY = /^[A-Z][A-Z0-9_]{0,9}-\d{1,9}$/;
// Project used when nothing else says which project the user means (the demo project).
const DEFAULT_PROJECT = 'BOLUS';

/** A user-facing error: the agent shows the message instead of a stack trace. */
export class ActionError extends Error {}

// ---- inputs and context ---------------------------------------------------------------------

/** The account of the person chatting with the agent (never taken from agent inputs). */
export function callerAccountId(payload, context) {
  const id = context?.principal?.accountId ?? payload?.context?.accountId ?? context?.accountId;
  if (!id) throw new ActionError('Could not identify the user making this request.');
  return id;
}

/** Project key from the input, else the project the user is looking at, else the demo project. */
export function resolveProjectKey(payload) {
  const raw = payload?.project ?? payload?.context?.jira?.projectKey ?? DEFAULT_PROJECT;
  return checkProjectKey(raw);
}

function checkProjectKey(raw) {
  const key = String(raw).trim().toUpperCase();
  if (!PROJECT_KEY.test(key)) throw new ActionError(`"${raw}" is not a valid Jira project key.`);
  return key;
}

/** Issue key (or TraceGuard id) from the input, else the issue the user is looking at. */
export function resolveIssueKey(payload) {
  const raw = payload?.issueKey ?? payload?.context?.jira?.issueKey;
  if (!raw) throw new ActionError('Please tell me which issue (for example BOLUS-42).');
  const key = String(raw).trim().toUpperCase();
  if (!ISSUE_KEY.test(key)) throw new ActionError(`"${raw}" is not a valid Jira issue key.`);
  return key;
}

// ---- permissions ----------------------------------------------------------------------------

async function assertPermissions(accountId, projectId, permissions) {
  const result = await jira('POST', '/rest/api/3/permissions/check', {
    accountId,
    projectPermissions: [{ permissions, projects: [Number(projectId)] }],
  });
  const granted = new Set(
    (result.projectPermissions ?? [])
      .filter((p) => (p.projects ?? []).map(Number).includes(Number(projectId)))
      .map((p) => p.permission),
  );
  const missing = permissions.filter((p) => !granted.has(p));
  if (missing.length) {
    throw new ActionError(`You don't have permission to do this in that project (${missing.join(', ')}).`);
  }
}

export const assertCanBrowse = (accountId, project) =>
  assertPermissions(accountId, project.id, ['BROWSE_PROJECTS']);

export const assertCanEdit = (accountId, project) =>
  assertPermissions(accountId, project.id, ['BROWSE_PROJECTS', 'ADD_COMMENTS', 'EDIT_ISSUES']);

// ---- loading --------------------------------------------------------------------------------

/** Load a project (with versions) and its trace graph, after checking the caller may see it. */
export async function loadForCaller(accountId, projectKey) {
  const project = await jira('GET', `/rest/api/3/project/${projectKey}`, undefined, { allow404: true });
  if (!project) throw new ActionError(`Project ${projectKey} was not found.`);
  await assertCanBrowse(accountId, project);

  const issues = await fetchProjectIssues(jira, projectKey);
  const { items, edges } = issuesToGraphInput(issues);
  const graph = new TraceGraph(items, edges);
  if (!items.some((i) => i.role !== 'work-item')) {
    throw new ActionError(
      `Project ${projectKey} has no TraceGuard design-control data. Open Apps → TraceGuard to load the demo data.`,
    );
  }
  return { project, graph };
}

/**
 * Load the project an issue belongs to and find the issue in it.
 * `keyOrId` may be a Jira key (BOLUS-14) or a TraceGuard id (RC-12). Projects tried, in order:
 * the `project` input, the project the user is viewing, the key's prefix, the demo project.
 */
export async function loadForIssue(accountId, payload, keyOrId) {
  const candidates = [
    payload?.project,
    payload?.context?.jira?.projectKey,
    keyOrId.split('-')[0],
    DEFAULT_PROJECT,
  ].filter(Boolean);

  const tried = new Set();
  for (const raw of candidates) {
    const projectKey = checkProjectKey(raw);
    if (tried.has(projectKey)) continue;
    tried.add(projectKey);
    const exists = await jira('GET', `/rest/api/3/project/${projectKey}`, undefined, { allow404: true });
    if (!exists) continue;
    const { project, graph } = await loadForCaller(accountId, projectKey);
    const item = findItem(graph, keyOrId);
    if (item) return { project, graph, item };
  }
  throw new ActionError(`${keyOrId} was not found in ${[...tried].join(' or ')}.`);
}

/** Find an item by Jira key, else by TraceGuard id (ref). */
export function findItem(graph, keyOrId) {
  return graph.get(keyOrId) ?? [...graph.items.values()].find((i) => i.ref === keyOrId) ?? null;
}

/** The version to assess: the one asked for, else the next unreleased one. */
export function pickVersion(project, requested) {
  const versions = (project.versions ?? []).filter((v) => !v.archived);
  if (requested) {
    const match = versions.find((v) => v.name === String(requested).trim());
    if (!match) {
      throw new ActionError(
        `Version "${requested}" does not exist in ${project.key}. Versions: ${versions.map((v) => v.name).join(', ')}.`,
      );
    }
    return match.name;
  }
  const next = versions.find((v) => !v.released) ?? versions[versions.length - 1];
  if (!next) throw new ActionError(`Project ${project.key} has no versions.`);
  return next.name;
}

// ---- output formatting ----------------------------------------------------------------------

/** "RC-12 (BOLUS-14)" for design-control items, the plain key for work items. */
export function label(graph, key) {
  const item = graph.get(key);
  return item?.ref && item.ref !== key ? `${item.ref} (${key})` : key;
}

/** Compact item description for the agent. */
export function brief(item) {
  return {
    key: item.key,
    id: item.ref ?? item.key,
    role: item.role,
    summary: item.summary,
    ...(item.props.safetyClass ? { safetyClass: item.props.safetyClass } : {}),
    ...(item.props.severity ? { severity: item.props.severity } : {}),
    ...(item.props.lastRun ? { lastRun: item.props.lastRun } : {}),
  };
}

/** Wrap an action so ActionErrors become a friendly answer instead of a failed call. */
export function action(handler) {
  return async (payload, context) => {
    try {
      return await handler(payload, context);
    } catch (e) {
      if (e instanceof ActionError) return { error: e.message };
      console.error(e);
      return { error: 'TraceGuard could not complete this request. Please try again.' };
    }
  };
}
