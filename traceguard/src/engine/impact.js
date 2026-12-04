/**
 * Safety impact of ONE issue: what the issue panel and the Rovo `get-trace` action show.
 *
 * For a work item (story / bug):
 *   which requirements it changes → which risk controls those build → which hazards they mitigate,
 *   and, per control, whether a verifying test has PASSED on the work item's fix version.
 *
 * For a design-control item (requirement, risk control, hazard, test, user need):
 *   its direct links upstream and downstream (TraceGraph.neighbourhood), plus for risk controls
 *   the same verification status per open version.
 *
 * Complexity: O(degree²) for one item (links of links), tiny in practice.
 */

/** Tests that verify a control directly or through a requirement that realizes it. */
export function testsForControl(graph, controlKey) {
  const keys = new Set(graph.sources(controlKey, 'verifies'));
  for (const reqKey of graph.sources(controlKey, 'realizes')) {
    for (const t of graph.sources(reqKey, 'verifies')) keys.add(t);
  }
  return [...keys].map((k) => graph.get(k));
}

/** Has any of these tests passed on `version`? */
export function verifiedOn(tests, version) {
  return tests.some((t) => t.props.lastRun?.version === version && t.props.lastRun?.result === 'pass');
}

/**
 * @returns {{
 *   item, role,
 *   touchesSafety: boolean,             // true if a risk control or hazard is involved
 *   changes: Array<{ requirement, hazards, controls: Array<{ control, hazards, tests, verified }> }>,
 *   neighbourhood                        // direct links, for every role
 * }}
 */
export function safetyImpact(graph, key) {
  const item = graph.get(key);
  if (!item) return null;
  const neighbourhood = graph.neighbourhood(key);

  // Work items: follow implements → realizes → mitigates.
  if (item.role === 'work-item') {
    // A work item can be planned for several versions; check the first (usual case: one).
    const version = item.fixVersions[0] ?? null;
    const changes = graph.targets(key, 'implements').map((reqKey) => ({
      requirement: graph.get(reqKey),
      hazards: graph.targets(reqKey, 'risk').map((h) => graph.get(h)),
      controls: graph.targets(reqKey, 'realizes').map((cKey) => controlStatus(graph, cKey, version)),
    }));
    const touchesSafety = changes.some((c) => c.controls.length > 0 || c.hazards.length > 0);
    return { item, role: item.role, version, touchesSafety, changes, neighbourhood };
  }

  // Risk controls: show verification status for every version a changing work item targets.
  if (item.role === 'risk-control') {
    const versions = new Set();
    for (const reqKey of graph.sources(key, 'realizes')) {
      for (const w of graph.sources(reqKey, 'implements')) {
        for (const v of graph.get(w).fixVersions) versions.add(v);
      }
    }
    const status = [...versions].sort().map((v) => controlStatus(graph, key, v));
    return { item, role: item.role, touchesSafety: true, status, neighbourhood };
  }

  return { item, role: item.role, touchesSafety: isSafetyRelevant(graph, key), neighbourhood };
}

/**
 * Is this design-control item part of a safety chain?
 * - hazards always are;
 * - a requirement is if it can cause a hazard or builds a risk control;
 * - a test is if it verifies a risk control, or a requirement that is safety-relevant.
 */
function isSafetyRelevant(graph, key) {
  const item = graph.get(key);
  if (item.role === 'hazard') return true;
  if (item.role === 'requirement') {
    return graph.targets(key, 'risk').length > 0 || graph.targets(key, 'realizes').length > 0;
  }
  if (item.role === 'test') {
    return graph.targets(key, 'verifies').some((target) =>
      graph.get(target).role === 'risk-control' || isSafetyRelevant(graph, target),
    );
  }
  return false;
}

function controlStatus(graph, controlKey, version) {
  const tests = testsForControl(graph, controlKey);
  return {
    control: graph.get(controlKey),
    version,
    hazards: graph.targets(controlKey, 'mitigates').map((h) => graph.get(h)),
    tests,
    verified: version ? verifiedOn(tests, version) : null,
  };
}
