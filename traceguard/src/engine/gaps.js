/**
 * Project-wide traceability gaps, independent of any release.
 * Used by the Rovo `find-gaps` action ("What is missing in our design controls?").
 *
 * Gaps found:
 *   hazardsWithoutControl      hazard that no risk control mitigates
 *   controlsWithoutRequirement risk control that no requirement realizes (nothing builds it)
 *   controlsWithoutTest        risk control with no verifying test (directly or via a requirement)
 *   controlsWithoutOwner       risk control with no owner
 *   requirementsWithoutTest    requirement with no verifying test
 *   requirementsWithoutSource  requirement not derived from any user need
 *   failingTests               test whose last run failed
 *
 * Complexity: O(items + edges).
 */
import { testsForControl } from './impact.js';

export function findGaps(graph) {
  const controls = graph.byRole('risk-control');
  const requirements = graph.byRole('requirement');

  return {
    hazardsWithoutControl: graph
      .byRole('hazard')
      .filter((h) => graph.sources(h.key, 'mitigates').length === 0),
    controlsWithoutRequirement: controls.filter((c) => graph.sources(c.key, 'realizes').length === 0),
    controlsWithoutTest: controls.filter((c) => testsForControl(graph, c.key).length === 0),
    controlsWithoutOwner: controls.filter((c) => !c.props.ownerAccountId),
    requirementsWithoutTest: requirements.filter((r) => graph.sources(r.key, 'verifies').length === 0),
    requirementsWithoutSource: requirements.filter((r) => graph.targets(r.key, 'derives').length === 0),
    failingTests: graph.byRole('test').filter((t) => t.props.lastRun?.result === 'fail'),
  };
}
