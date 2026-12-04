/**
 * Frontend data helpers shared by the TraceGuard page and the issue panel.
 * All calls go through `jira` (requestJira as the logged-in user).
 */
import { jira } from './jiraClient.js';
import { fetchProjectIssues } from '../jira/fetch.js';
import { issuesToGraphInput } from '../jira/adapter.js';
import { PROPERTY_KEY } from '../jira/schema.js';
import { TraceGraph } from '../engine/graph.js';

/** Load every issue of a project and build its trace graph. */
export async function loadProjectGraph(projectKey) {
  const issues = await fetchProjectIssues(jira, projectKey);
  const { items, edges } = issuesToGraphInput(issues);
  return new TraceGraph(items, edges);
}

/** Version names of a project, oldest first, without archived ones. */
export async function loadVersions(projectKey) {
  const versions = await jira('GET', `/rest/api/3/project/${projectKey}/versions`);
  return versions.filter((v) => !v.archived);
}

/**
 * Save a new test result on a test issue's `traceguard` property.
 * We rebuild the full property from the graph item, because Jira replaces the whole value.
 */
export async function recordTestRun(item, version, result) {
  const today = new Date().toISOString().slice(0, 10);
  const value = {
    role: item.role,
    ...(item.ref && item.ref !== item.key ? { ref: item.ref } : {}),
    ...item.props,
    lastRun: { version, result, date: today },
  };
  await jira('PUT', `/rest/api/3/issue/${item.key}/properties/${PROPERTY_KEY}`, value);
}
