/**
 * Rovo action handlers. Each is wired to an `action` module in manifest.yml and is usable by the
 * TraceGuard agent and, through rovo:mcp, by external AI tools.
 *
 *   assess-release              GET     Is a release safe to ship? Verdict + findings + chains.
 *   get-trace                   GET     Safety trace of one issue (story, requirement, control...).
 *   find-gaps                   GET     Project-wide traceability gaps.
 *   record-impact-assessment    CREATE  Save a change-impact assessment the user approved, as a
 *                                       Jira comment + the `impactAssessment` issue property.
 *
 * Deliberately NOT offered: recording a test as passed. Test results are evidence and must be
 * recorded by a person (TraceGuard issue panel), never by an AI agent.
 *
 * Every handler: identify the caller from the context, check their Jira permissions, then act.
 */
import { jira } from './jiraApp.js';
import {
  action,
  ActionError,
  assertCanEdit,
  brief,
  callerAccountId,
  label,
  loadForCaller,
  loadForIssue,
  pickVersion,
  resolveIssueKey,
  resolveProjectKey,
} from './service.js';
import { evaluateRelease, hasImpactAssessment } from '../engine/gate.js';
import { safetyImpact } from '../engine/impact.js';
import { findGaps } from '../engine/gaps.js';
import { LINK_TYPES, PROPERTY_KEY } from '../jira/schema.js';

const VERDICT = {
  red: 'NOT SAFE TO SHIP',
  amber: 'SHIP WITH CAUTION',
  green: 'READY TO SHIP',
};

// ---- assess-release -------------------------------------------------------------------------

export const assessRelease = action(async (payload, context) => {
  const accountId = callerAccountId(payload, context);
  const { project, graph } = await loadForCaller(accountId, resolveProjectKey(payload));
  const version = pickVersion(project, payload?.version);
  return releaseReport(project, graph, version);
});

function releaseReport(project, graph, version) {
  const result = evaluateRelease(graph, version);
  return {
    project: project.key,
    version,
    status: result.status,
    verdict: VERDICT[result.status],
    inScope: {
      workItems: result.scope.workItems.length,
      requirements: result.scope.requirements.length,
      changedRiskControls: result.scope.controls.map((k) => label(graph, k)),
      hazards: result.scope.hazards.map((k) => label(graph, k)),
    },
    findings: result.findings.map((f) => ({
      rule: f.rule,
      level: f.level === 'red' ? 'blocks release' : 'warning',
      message: f.message,
      chain: f.path.map((k) => label(graph, k)).join(' → '),
    })),
  };
}

// ---- get-trace ------------------------------------------------------------------------------

export const getTrace = action(async (payload, context) => {
  const accountId = callerAccountId(payload, context);
  const { graph, item } = await loadForIssue(accountId, payload, resolveIssueKey(payload));
  return traceReport(graph, safetyImpact(graph, item.key));
});

function traceReport(graph, impact) {
  const base = {
    issue: brief(impact.item),
    touchesPatientSafety: impact.touchesSafety,
  };

  if (impact.role === 'work-item') {
    return {
      ...base,
      fixVersion: impact.version,
      hasImpactAssessment: hasImpactAssessment(impact.item.props),
      changes: impact.changes.map((c) => ({
        requirement: brief(c.requirement),
        canCauseHazards: c.hazards.map(brief),
        riskControls: c.controls.map((s) => ({
          control: brief(s.control),
          mitigates: s.hazards.map(brief),
          verifiedOnFixVersion: s.verified,
          tests: s.tests.map(brief),
        })),
      })),
    };
  }

  // Design-control items: their direct links, with Jira's wording ("realizes", "is verified by").
  const links = [];
  for (const t of LINK_TYPES) {
    for (const item of impact.neighbourhood.outgoing[t.kind] ?? []) links.push({ relation: t.outward, item: brief(item) });
    for (const item of impact.neighbourhood.incoming[t.kind] ?? []) links.push({ relation: t.inward, item: brief(item) });
  }
  return {
    ...base,
    links,
    ...(impact.status
      ? {
          verificationByVersion: impact.status.map((s) => ({
            version: s.version,
            verified: s.verified,
            tests: s.tests.map(brief),
          })),
        }
      : {}),
  };
}

// ---- find-gaps ------------------------------------------------------------------------------

export const findGapsAction = action(async (payload, context) => {
  const accountId = callerAccountId(payload, context);
  const { project, graph } = await loadForCaller(accountId, resolveProjectKey(payload));
  const gaps = findGaps(graph);
  const out = Object.fromEntries(Object.entries(gaps).map(([name, list]) => [name, list.map(brief)]));
  const total = Object.values(gaps).reduce((n, list) => n + list.length, 0);
  return { project: project.key, totalGaps: total, ...out };
});

// ---- record-impact-assessment ---------------------------------------------------------------

export const recordImpactAssessment = action(async (payload, context) => {
  const accountId = callerAccountId(payload, context);
  const requested = resolveIssueKey(payload);
  const text = String(payload?.assessment ?? '').trim();
  if (text.length < 40) {
    throw new ActionError('The assessment is too short. Draft it first, show it to the user, then record it.');
  }
  if (text.length > 8000) throw new ActionError('The assessment is too long (max 8000 characters).');

  const { project, graph, item } = await loadForIssue(accountId, payload, requested);
  await assertCanEdit(accountId, project);
  if (item.role !== 'work-item') {
    throw new ActionError(
      `${requested} is a ${item.role}; impact assessments belong on the story or bug that makes the change.`,
    );
  }
  const issueKey = item.key;

  // 1. The assessment itself, as a comment people can read in the issue.
  const today = new Date().toISOString().slice(0, 10);
  const comment = await jira('POST', `/rest/api/3/issue/${issueKey}/comment`, {
    body: assessmentDoc(text, accountId, today),
  });

  // 2. Record it in the traceguard property, so gate rule G5 sees it. Merge with what is there.
  const existing = await jira('GET', `/rest/api/3/issue/${issueKey}/properties/${PROPERTY_KEY}`, undefined, {
    allow404: true,
  });
  const value = {
    role: 'work-item',
    ...(existing?.value ?? {}),
    impactAssessment: { commentId: comment.id, date: today, approvedBy: accountId },
  };
  await jira('PUT', `/rest/api/3/issue/${issueKey}/properties/${PROPERTY_KEY}`, value);

  // 3. Re-check the release, so the agent can tell the user what changed.
  item.props = { ...item.props, impactAssessment: value.impactAssessment };
  const version = item.fixVersions[0];
  return {
    recorded: true,
    issue: issueKey,
    commentId: comment.id,
    ...(version ? { releaseAfterRecording: releaseReport(project, graph, version) } : {}),
  };
});

/** The comment body in Atlassian Document Format (Jira's rich-text JSON). */
function assessmentDoc(text, accountId, date) {
  const paragraphs = text.split(/\n\s*\n/).map((block) => {
    const lines = block.split('\n');
    // Keep single line breaks inside a paragraph as hard breaks.
    const content = lines.flatMap((line, i) => [
      ...(i > 0 ? [{ type: 'hardBreak' }] : []),
      ...(line ? [{ type: 'text', text: line }] : []),
    ]);
    return { type: 'paragraph', content };
  });
  return {
    type: 'doc',
    version: 1,
    content: [
      { type: 'heading', attrs: { level: 3 }, content: [{ type: 'text', text: 'Change-impact assessment (TraceGuard)' }] },
      ...paragraphs,
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: 'Drafted by the TraceGuard Rovo agent and approved by ', marks: [{ type: 'em' }] },
          { type: 'mention', attrs: { id: accountId } },
          {
            type: 'text',
            text: ` on ${date}. Decision support only: review before release.`,
            marks: [{ type: 'em' }],
          },
        ],
      },
    ],
  };
}
