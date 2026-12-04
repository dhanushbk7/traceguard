/**
 * Reads every issue of a project that TraceGuard cares about, with the fields and the
 * `traceguard` property the adapter needs. Uses the same `jira(method, path, body)` function
 * as the demo loader (see demo/loader.js), so it works in the browser and in tests.
 *
 * Jira's search API returns at most 100 issues per page here; `nextPageToken` gives the next page.
 * Complexity: one request per 100 issues.
 */
import { PROPERTY_KEY } from './schema.js';

export async function fetchProjectIssues(jira, projectKey) {
  const issues = [];
  let nextPageToken;
  do {
    const page = await jira('POST', '/rest/api/3/search/jql', {
      jql: `project = ${projectKey} ORDER BY key ASC`,
      fields: ['summary', 'status', 'issuetype', 'fixVersions', 'issuelinks'],
      properties: [PROPERTY_KEY],
      maxResults: 100,
      ...(nextPageToken ? { nextPageToken } : {}),
    });
    issues.push(...(page.issues ?? []));
    nextPageToken = page.nextPageToken;
  } while (nextPageToken);
  return issues;
}
