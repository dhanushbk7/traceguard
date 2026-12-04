/**
 * Adapter: turns Jira issue JSON (from the issue search REST API) into the plain items and edges
 * that the trace engine understands. No network calls here, so it can be unit-tested.
 *
 * Expected input: issues as returned by POST /rest/api/3/search/jql with
 *   fields: ['summary', 'status', 'issuetype', 'fixVersions', 'issuelinks']
 *   properties: ['traceguard']
 *
 * Complexity: O(issues + links).
 */
import { PROPERTY_KEY, KIND_BY_LINK_NAME } from './schema.js';

/** One Jira issue → one engine item. */
export function issueToItem(issue) {
  const prop = issue.properties?.[PROPERTY_KEY] ?? {};
  // Split the stored property into the role (used by the engine) and everything else (props).
  const { role = 'work-item', ref, ...props } = prop;
  return {
    key: issue.key,
    role,
    ref: ref ?? issue.key,
    // Design-control summaries start with "[SRS-031] "; drop it because `ref` already holds it.
    summary: (issue.fields?.summary ?? '').replace(/^\[[^\]]+\]\s*/, ''),
    status: issue.fields?.status?.name ?? '',
    statusCategory: issue.fields?.status?.statusCategory?.key ?? '', // 'new' | 'indeterminate' | 'done'
    issueType: issue.fields?.issuetype?.name ?? '',
    fixVersions: (issue.fields?.fixVersions ?? []).map((v) => v.name),
    props,
  };
}

/**
 * The trace edges stored on one issue.
 *
 * Every Jira link appears on BOTH issues it connects: as `outwardIssue` on one side and
 * `inwardIssue` on the other. We only read the outward side, so each link becomes exactly one
 * edge. Links whose type is not a TraceGuard type (e.g. "Blocks") are ignored.
 */
export function issueToEdges(issue) {
  const edges = [];
  for (const link of issue.fields?.issuelinks ?? []) {
    const kind = KIND_BY_LINK_NAME[link.type?.name];
    if (!kind || !link.outwardIssue) continue;
    edges.push({ from: issue.key, to: link.outwardIssue.key, kind });
  }
  return edges;
}

/** All issues → { items, edges }, ready for `new TraceGraph(items, edges)`. */
export function issuesToGraphInput(issues) {
  return {
    items: issues.map(issueToItem),
    edges: issues.flatMap(issueToEdges),
  };
}
