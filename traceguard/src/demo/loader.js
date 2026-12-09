/**
 * Demo data loader: creates the fictional "Bolus Calculator" project in the user's Jira site.
 *
 * It runs in the browser (UI Kit frontend) and talks to Jira through a `jira` function that the
 * caller passes in. In the app that function wraps `requestJira` from @forge/bridge, so every call
 * runs AS THE LOGGED-IN USER and Jira's own permission checks apply. In tests it is a fake.
 *
 *   jira(method, path, body?) → Promise<parsed JSON | null>   (throws on HTTP errors)
 *
 * The work is split into steps so the page can show progress, and so no single step runs long:
 *   1. setup   – check user, create TraceGuard link types, project and versions
 *   2. issues  – create all design-control items and work items (bulk API, 50 per call)
 *   3. links   – create the trace links between them
 *
 * Calls: about 6 + (link types missing) + 1 bulk call + one call per link (≈ 60 in total).
 */
import { DEMO_PROJECT, DEMO_VERSIONS, DEMO_ITEMS, DEMO_LINKS } from './bolusData.js';
import { LINK_TYPES, PROPERTY_KEY } from '../jira/schema.js';
import { fetchProjectIssues } from '../jira/fetch.js';

const BULK_LIMIT = 50; // Jira's bulk create accepts at most 50 issues per request.

/**
 * Step 1. Returns the context the later steps need, or { alreadyLoaded: true }.
 */
export async function setup(jira) {
  const me = await jira('GET', '/rest/api/3/myself');

  // --- Link types: create any TraceGuard link type that the site doesn't have yet -----------
  const existing = await jira('GET', '/rest/api/3/issueLinkType');
  const names = new Set(existing.issueLinkTypes.map((t) => t.name));
  for (const t of LINK_TYPES) {
    if (!names.has(t.name)) {
      await jira('POST', '/rest/api/3/issueLinkType', {
        name: t.name,
        inward: t.inward,
        outward: t.outward,
      });
    }
  }

  // --- Project: reuse it if it exists, otherwise create a company-managed Kanban project ----
  let project = await jira('GET', `/rest/api/3/project/${DEMO_PROJECT.key}`, undefined, { allow404: true });
  if (project) {
    // Stop if demo data is already there, so we never create duplicates.
    const found = await jira('POST', '/rest/api/3/search/jql', {
      jql: `project = ${DEMO_PROJECT.key} AND labels = traceguard`,
      maxResults: 1,
      fields: ['summary'],
    });
    if (found.issues?.length) return { alreadyLoaded: true, projectKey: DEMO_PROJECT.key };
  } else {
    await jira('POST', '/rest/api/3/project', {
      key: DEMO_PROJECT.key,
      name: DEMO_PROJECT.name,
      projectTypeKey: 'software',
      projectTemplateKey: 'com.pyxis.greenhopper.jira:gh-simplified-kanban-classic',
      leadAccountId: me.accountId,
      assigneeType: 'UNASSIGNED',
    });
    project = await jira('GET', `/rest/api/3/project/${DEMO_PROJECT.key}`);
  }

  // --- Versions: create the ones that are missing ---------------------------------------------
  const versionNames = new Set((project.versions ?? []).map((v) => v.name));
  for (const v of DEMO_VERSIONS) {
    if (!versionNames.has(v.name)) {
      await jira('POST', '/rest/api/3/version', {
        name: v.name,
        projectId: project.id,
        released: v.released,
      });
    }
  }

  // --- Issue types: "Task" for design-control items, "Story" (or Task) for work items --------
  const typeNames = (project.issueTypes ?? []).filter((t) => !t.subtask).map((t) => t.name);
  const pick = (...wanted) => wanted.find((n) => typeNames.includes(n)) ?? typeNames[0];

  return {
    alreadyLoaded: false,
    projectKey: DEMO_PROJECT.key,
    projectId: project.id,
    accountId: me.accountId,
    controlType: pick('Task'),
    workType: pick('Story', 'Task'),
  };
}

/**
 * Step 2. Creates every demo item as a Jira issue. Returns { refToKey: { 'SRS-031': 'BOLUS-17', ... } }.
 */
export async function createIssues(jira, ctx) {
  const bodies = DEMO_ITEMS.map((item) => issueBody(item, ctx));
  const refToKey = {};

  for (let i = 0; i < bodies.length; i += BULK_LIMIT) {
    const chunk = bodies.slice(i, i + BULK_LIMIT);
    const result = await jira('POST', '/rest/api/3/issue/bulk', { issueUpdates: chunk });
    if (result.errors?.length) {
      throw new Error(`Jira rejected ${result.errors.length} issue(s): ${JSON.stringify(result.errors[0])}`);
    }
    // Jira returns the created issues in the same order as the request.
    result.issues.forEach((created, j) => {
      refToKey[DEMO_ITEMS[i + j].ref] = created.key;
    });
  }
  return { refToKey };
}

/**
 * Step 3. Creates trace links. `onProgress(done, total)` lets the page show a progress bar.
 */
export async function createLinks(jira, refToKey, onProgress = () => {}) {
  let done = 0;
  for (const { from, to, kind } of DEMO_LINKS) {
    const type = LINK_TYPES.find((t) => t.kind === kind);
    await jira('POST', '/rest/api/3/issueLink', linkBody(type.name, refToKey[from], refToKey[to]));
    onProgress(++done, DEMO_LINKS.length);
  }
}

/**
 * Body for POST /rest/api/3/issueLink so that reading `fromKey` shows `toKey` under
 * `outwardIssue` (see jira/schema.js). In Jira's API the issue given as `inwardIssue` is the one
 * whose view shows the OUTWARD description. If a check on a real site shows the opposite,
 * swap the two lines below; the adapter and engine do not change.
 */
export function linkBody(typeName, fromKey, toKey) {
  return {
    type: { name: typeName },
    inwardIssue: { key: fromKey },
    outwardIssue: { key: toKey },
  };
}

// ---- reset ------------------------------------------------------------------------------------

/**
 * Put the demo project back to its starting state, e.g. before re-recording the video or when a
 * judge wants to run the story again. It rewrites only the `traceguard` issue properties (test
 * runs, recorded impact assessments, owners) to their seed values; issues, links and comments are
 * left alone, so nothing is deleted.
 *
 * Demo items are matched by ref (design controls) or by exact summary (work items).
 * Returns { checked, restored }. Calls: one search + one PUT per changed issue.
 */
export async function resetDemo(jira, onProgress = () => {}) {
  const me = await jira('GET', '/rest/api/3/myself');
  const issues = await fetchProjectIssues(jira, DEMO_PROJECT.key);

  const byRef = new Map(DEMO_ITEMS.filter((i) => i.role !== 'work-item').map((i) => [i.ref, i]));
  const bySummary = new Map(DEMO_ITEMS.filter((i) => i.role === 'work-item').map((i) => [i.summary, i]));

  // Work out which issues differ from their seed value first, so progress is accurate.
  const changes = [];
  for (const issue of issues) {
    const current = issue.properties?.[PROPERTY_KEY];
    const item = current?.ref ? byRef.get(current.ref) : bySummary.get(issue.fields?.summary);
    if (!item) continue; // not a demo issue (someone added their own): leave it untouched
    const wanted = seedProperty(item, me.accountId);
    if (!sameJson(current, wanted)) changes.push({ key: issue.key, wanted });
  }

  let done = 0;
  for (const { key, wanted } of changes) {
    await jira('PUT', `/rest/api/3/issue/${key}/properties/${PROPERTY_KEY}`, wanted);
    onProgress(++done, changes.length);
  }
  return { checked: issues.length, restored: changes.length };
}

/**
 * The `traceguard` property a demo item starts with: its role and the structured fields the gate
 * rules read. Work items keep their real Jira key, so only design-control items store a ref.
 */
export function seedProperty(item, accountId) {
  const { owner, ...props } = item.props ?? {};
  return {
    role: item.role,
    ...(item.role === 'work-item' ? {} : { ref: item.ref }),
    ...props,
    ...(owner === 'installer' ? { ownerAccountId: accountId } : {}),
  };
}

// Compare two plain JSON values regardless of key order.
function sameJson(a, b) {
  const norm = (v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, norm(v[k])]))
      : v;
  return JSON.stringify(norm(a)) === JSON.stringify(norm(b));
}

// ---- helpers ---------------------------------------------------------------------------------

/** One demo item → the body of one issue in a bulk-create request. */
export function issueBody(item, ctx) {
  const isWork = item.role === 'work-item';

  // Design-control items carry a [REF] prefix so people can recognise them at a glance.
  const summary = isWork ? item.summary : `[${item.ref}] ${item.summary}`;

  const property = seedProperty(item, ctx.accountId);

  return {
    fields: {
      project: { key: ctx.projectKey },
      issuetype: { name: isWork ? ctx.workType : ctx.controlType },
      summary,
      labels: ['traceguard', `tg-${item.role}`],
      ...(item.fixVersions ? { fixVersions: item.fixVersions.map((name) => ({ name })) } : {}),
      description: describe(item),
    },
    // Issue properties can be set in the same request that creates the issue.
    properties: [{ key: PROPERTY_KEY, value: property }],
  };
}

/** A short description in Atlassian Document Format (ADF), Jira's rich-text JSON. */
function describe(item) {
  const lines = [`TraceGuard demo item (${item.role}). Synthetic data for a fictional product.`];
  const p = item.props ?? {};
  if (p.safetyClass) lines.push(`Software safety class: ${p.safetyClass}`);
  if (p.severity) lines.push(`Severity: ${p.severity}, probability: ${p.probability}`);
  // No "Last run" line here: descriptions are static, the live result is in the TraceGuard section.
  if (item.role === 'test') lines.push('Latest test result: see "TraceGuard safety trace" in the Apps section.');
  return {
    type: 'doc',
    version: 1,
    content: lines.map((text) => ({ type: 'paragraph', content: [{ type: 'text', text }] })),
  };
}
