/**
 * Release gate: decides whether a fix version is safe to ship, and explains why not.
 *
 * Input: a TraceGraph and a version name (e.g. '2.3.0').
 * Output: { version, status: 'green' | 'amber' | 'red', scope, findings: [...] }
 *
 * A finding is { rule, level, message, path } where `path` is the chain of issue keys that leads
 * to the problem (work item → requirement → risk control → hazard → test). The UI, the Rovo agent
 * and the MCP tools all show this path, so every verdict can be checked by a human.
 *
 * Rules (see DESIGN.md section 5):
 *   G1 red    A risk control changed in this version has no test that PASSED on this version
 *   G2 red    A hazard in scope has no risk control
 *   G3 red    A requirement in scope has no verifying test (amber unless safety class C)
 *   G4 red    A verifying test in scope last FAILED
 *   G5 amber  A work item that changes a risk control has no change-impact assessment
 *   G6 amber  A changed risk control has no owner
 *
 * Complexity: O(items + edges) for one version, because each item in scope is visited a
 * constant number of times.
 */

import { testsForControl, verifiedOn } from './impact.js';

/** Work out which items a release touches. */
export function releaseScope(graph, version) {
  // 1. Work items planned for this version.
  const workItems = graph.byRole('work-item').filter((w) => w.fixVersions.includes(version));

  // 2. Requirements those work items change.
  const requirements = new Set();
  for (const w of workItems) {
    for (const r of graph.targets(w.key, 'implements')) requirements.add(r);
  }

  // 3. Risk controls built by those requirements: these controls have CHANGED in this version.
  const controls = new Set();
  for (const r of requirements) {
    for (const c of graph.targets(r, 'realizes')) controls.add(c);
  }

  // 4. Hazards reachable from the changed requirements or controls.
  const hazards = new Set();
  for (const r of requirements) for (const h of graph.targets(r, 'risk')) hazards.add(h);
  for (const c of controls) for (const h of graph.targets(c, 'mitigates')) hazards.add(h);

  return {
    workItems: workItems.map((w) => w.key),
    requirements: [...requirements],
    controls: [...controls],
    hazards: [...hazards],
  };
}

export function evaluateRelease(graph, version) {
  const scope = releaseScope(graph, version);
  const findings = [];

  // ---- G1: every changed risk control needs a test that passed ON THIS VERSION -------------
  for (const controlKey of scope.controls) {
    const control = graph.get(controlKey);
    // Tests can verify the control directly or verify a requirement that realizes it.
    // Same helpers as the issue panel, so the panel and the gate never disagree.
    const tests = testsForControl(graph, controlKey);
    const passedHere = verifiedOn(tests, version);
    if (!passedHere) {
      const path = changePath(graph, scope, controlKey);
      const hazards = graph.targets(controlKey, 'mitigates');
      const testText = tests.length
        ? tests.map((t) => `${name(graph, t.key)} (last run: ${describeRun(t.props.lastRun)})`).join(', ')
        : 'no verifying test';
      findings.push({
        rule: 'G1',
        level: 'red',
        message:
          `Risk control ${name(graph, controlKey)} "${control.summary}" changed in ${version}` +
          (hazards.length ? ` (mitigates ${hazards.map((h) => name(graph, h)).join(', ')})` : '') +
          ` but has not been verified on ${version}. Tests: ${testText}.`,
        path: [...path, ...hazards, ...tests.map((t) => t.key)],
      });
    }

    // ---- G6: a changed control must have an owner ------------------------------------------
    if (!control.props.ownerAccountId) {
      findings.push({
        rule: 'G6',
        level: 'amber',
        message: `Risk control ${name(graph, controlKey)} has no owner to approve the change.`,
        path: [controlKey],
      });
    }
  }

  // ---- G2: every hazard in scope needs at least one risk control -----------------------------
  for (const hazardKey of scope.hazards) {
    if (graph.sources(hazardKey, 'mitigates').length === 0) {
      findings.push({
        rule: 'G2',
        level: 'red',
        message: `Hazard ${name(graph, hazardKey)} "${graph.get(hazardKey).summary}" has no risk control.`,
        path: [hazardKey],
      });
    }
  }

  // ---- G3 + G4: requirements in scope need tests, and those tests must not be failing --------
  for (const reqKey of scope.requirements) {
    const req = graph.get(reqKey);
    const tests = graph.sources(reqKey, 'verifies').map((k) => graph.get(k));
    if (tests.length === 0) {
      findings.push({
        rule: 'G3',
        level: req.props.safetyClass === 'C' ? 'red' : 'amber',
        message:
          `Requirement ${name(graph, reqKey)} (safety class ${req.props.safetyClass ?? 'unknown'}) ` +
          `changes in ${version} but has no verifying test.`,
        path: [reqKey],
      });
    }
    for (const t of tests) {
      if (t.props.lastRun?.result === 'fail') {
        findings.push({
          rule: 'G4',
          level: 'red',
          message: `Test ${name(graph, t.key)} for ${name(graph, reqKey)} last failed (${describeRun(t.props.lastRun)}).`,
          path: [reqKey, t.key],
        });
      }
    }
  }

  // ---- G5: work items that change a risk control need a change-impact assessment ------------
  for (const workKey of scope.workItems) {
    const touchesControl = graph
      .targets(workKey, 'implements')
      .some((r) => graph.targets(r, 'realizes').length > 0);
    if (touchesControl && !hasImpactAssessment(graph.get(workKey).props)) {
      findings.push({
        rule: 'G5',
        level: 'amber',
        message: `${name(graph, workKey)} changes a risk control but has no change-impact assessment.`,
        path: [workKey],
      });
    }
  }

  const status = findings.some((f) => f.level === 'red')
    ? 'red'
    : findings.some((f) => f.level === 'amber')
      ? 'amber'
      : 'green';

  return { version, status, scope, findings };
}

// ---- helpers ---------------------------------------------------------------------------------

/** The work item(s) and requirement(s) in this release that lead to a changed control. */
function changePath(graph, scope, controlKey) {
  const path = [];
  for (const reqKey of graph.sources(controlKey, 'realizes')) {
    if (!scope.requirements.includes(reqKey)) continue;
    const workKeys = graph.sources(reqKey, 'implements').filter((w) => scope.workItems.includes(w));
    path.push(...workKeys, reqKey);
  }
  return [...unique(path), controlKey];
}

function describeRun(run) {
  if (!run) return 'never run';
  return `${run.result} on ${run.version}${run.date ? `, ${run.date}` : ''}`;
}

function unique(list) {
  return [...new Set(list)];
}

/** Human-readable id for messages: the design-control ref (e.g. 'RC-12') or else the issue key. */
function name(graph, key) {
  return graph.get(key)?.ref ?? key;
}

/**
 * A change-impact assessment is recorded either by the Rovo agent (`impactAssessment`, a Jira
 * comment) or, in older data, as a page id (`impactAssessmentPageId`).
 */
export function hasImpactAssessment(props) {
  return Boolean(props.impactAssessment || props.impactAssessmentPageId);
}
