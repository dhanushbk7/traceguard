/**
 * TraceGuard issue panel: the safety trace of the issue being viewed.
 *
 * - Work item (story/bug): which requirements it changes, which risk controls and hazards that
 *   touches, and whether each control's tests have passed on the work item's fix version.
 * - Risk control: verification status per version, plus its direct links.
 * - Test: its last run, and a small form to record a new run (pass/fail on a version).
 * - Other design-control items: their direct links upstream and downstream.
 */
import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box,
  Button,
  Inline,
  Link,
  Lozenge,
  SectionMessage,
  Select,
  Spinner,
  Stack,
  Strong,
  Text,
  useProductContext,
} from '@forge/react';

import { loadProjectGraph, loadVersions, recordTestRun } from '../traceData.js';
import { safetyImpact } from '../../engine/impact.js';
import { LINK_TYPES } from '../../jira/schema.js';

const ROLE_LABEL = {
  'user-need': 'User need',
  requirement: 'Requirement',
  hazard: 'Hazard',
  'risk-control': 'Risk control',
  test: 'Verification test',
  'work-item': 'Work item',
};

const App = () => {
  const context = useProductContext();
  const issueKey = context?.extension?.issue?.key;
  const projectKey = context?.extension?.project?.key;

  const [graph, setGraph] = useState(null);
  const [versions, setVersions] = useState([]);
  const [error, setError] = useState(null);

  async function refresh() {
    try {
      const [g, v] = await Promise.all([loadProjectGraph(projectKey), loadVersions(projectKey)]);
      setGraph(g);
      setVersions(v);
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    if (projectKey) refresh();
  }, [projectKey]);

  if (error) return <SectionMessage appearance="error" title="Could not load the trace"><Text>{error}</Text></SectionMessage>;
  if (!graph) return <Spinner label="Loading safety trace" />;

  const impact = safetyImpact(graph, issueKey);
  if (!impact || (impact.role === 'work-item' && impact.changes.length === 0 && !hasLinks(impact))) {
    return <Text>This issue is not linked to any requirement, risk control or test.</Text>;
  }

  return (
    <Stack space="space.200">
      <Header graph={graph} impact={impact} />
      {impact.role === 'work-item' && <WorkItemImpact graph={graph} impact={impact} />}
      {impact.role === 'risk-control' && <ControlStatus graph={graph} impact={impact} />}
      {impact.role === 'test' && (
        <TestRun item={impact.item} versions={versions} onSaved={refresh} />
      )}
      {impact.role !== 'work-item' && <Neighbourhood graph={graph} impact={impact} />}
    </Stack>
  );
};

/** Role, safety class and the "touches patient safety" badge. */
const Header = ({ impact }) => (
  <Inline space="space.100" alignBlock="center" shouldWrap>
    <Lozenge>{ROLE_LABEL[impact.role]}</Lozenge>
    {impact.item.props.safetyClass && <Lozenge>Safety class {impact.item.props.safetyClass}</Lozenge>}
    {impact.touchesSafety ? (
      <Lozenge appearance="removed" isBold>Touches patient safety</Lozenge>
    ) : (
      <Lozenge appearance="success">No safety impact found</Lozenge>
    )}
  </Inline>
);

/** For a story/bug: requirement → risk controls (verified or not) → hazards. */
const WorkItemImpact = ({ graph, impact }) => (
  <Stack space="space.200">
    {impact.changes.map(({ requirement, hazards, controls }) => (
      <Stack key={requirement.key} space="space.100">
        <Text>
          Changes <IssueLink graph={graph} item={requirement} />: {requirement.summary}
        </Text>
        {controls.length === 0 && hazards.length === 0 && (
          <Text>No risk control or hazard is linked to this requirement.</Text>
        )}
        {hazards.map((h) => (
          <Text key={h.key}>
            Can cause hazard <IssueLink graph={graph} item={h} />: {h.summary}
          </Text>
        ))}
        {controls.map((c) => (
          <ControlLine key={c.control.key} graph={graph} status={c} />
        ))}
      </Stack>
    ))}
  </Stack>
);

/** One risk control with its verification verdict for a version. */
const ControlLine = ({ graph, status }) => (
  <SectionMessage
    appearance={status.verified ? 'success' : 'warning'}
    title={`${status.control.ref}: ${status.verified ? 'verified' : 'needs re-verification'} on ${status.version ?? 'no version'}`}
  >
    <Text>
      <IssueLink graph={graph} item={status.control} /> {status.control.summary}
      {status.hazards.length > 0 ? ` (mitigates ${status.hazards.map((h) => h.ref).join(', ')})` : ''}
    </Text>
    {status.tests.length === 0 && <Text>No verifying test.</Text>}
    {status.tests.map((t) => (
      <Text key={t.key}>
        <IssueLink graph={graph} item={t} /> {t.summary}: {describeRun(t.props.lastRun)}
      </Text>
    ))}
  </SectionMessage>
);

const ControlStatus = ({ graph, impact }) =>
  impact.status.length === 0 ? (
    <Text>No open work changes this risk control.</Text>
  ) : (
    <Stack space="space.100">
      {impact.status.map((s) => (
        <ControlLine key={s.version} graph={graph} status={s} />
      ))}
    </Stack>
  );

/** Last run of a test, and buttons to record a new pass/fail on a chosen version. */
const TestRun = ({ item, versions, onSaved }) => {
  // `chosen` stays null until the user picks one; until then we default to the next release
  // (computed on every render, so it also works when the version list arrives after mounting).
  const [chosen, setVersion] = useState(null);
  const version = chosen ?? versions.find((v) => !v.released)?.name ?? versions[0]?.name;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  async function save(result) {
    setSaving(true);
    setError(null);
    try {
      await recordTestRun(item, version, result);
      await onSaved();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Stack space="space.100">
      <Text>
        <Strong>Last run:</Strong> {describeRun(item.props.lastRun)}
      </Text>
      <Inline space="space.100" alignBlock="center" shouldWrap>
        <Box xcss={{ minWidth: '120px' }}>
          <Select
            inputId="run-version"
            options={versions.map((v) => ({ label: v.name, value: v.name }))}
            value={version ? { label: version, value: version } : null}
            onChange={(o) => setVersion(o.value)}
          />
        </Box>
        <Button appearance="primary" isDisabled={!version || saving} onClick={() => save('pass')}>
          Record pass
        </Button>
        <Button appearance="danger" isDisabled={!version || saving} onClick={() => save('fail')}>
          Record fail
        </Button>
      </Inline>
      {error && <Text>{error}</Text>}
    </Stack>
  );
};

/** Direct links of a design-control item, grouped by relation ("realizes", "is verified by"…). */
const Neighbourhood = ({ graph, impact }) => {
  const groups = [];
  for (const t of LINK_TYPES) {
    const out = impact.neighbourhood.outgoing[t.kind];
    const inc = impact.neighbourhood.incoming[t.kind];
    if (out) groups.push({ label: capitalise(t.outward), items: out });
    if (inc) groups.push({ label: capitalise(t.inward), items: inc });
  }
  if (groups.length === 0) return <Text>No trace links yet.</Text>;
  return (
    <Stack space="space.100">
      {/* One row per relation; Inline keeps the links side by side instead of one per line. */}
      {groups.map((g) => (
        <Inline key={g.label} space="space.100" shouldWrap>
          <Text>
            <Strong>{g.label}:</Strong>
          </Text>
          {g.items.map((it) => (
            <IssueLink key={it.key} graph={graph} item={it} />
          ))}
        </Inline>
      ))}
    </Stack>
  );
};

/** "RC-12" linking to its Jira issue (or the plain key for work items). */
const IssueLink = ({ item }) => <Link href={`/browse/${item.key}`}>{item.ref ?? item.key}</Link>;

function hasLinks(impact) {
  return Object.keys(impact.neighbourhood.outgoing).length + Object.keys(impact.neighbourhood.incoming).length > 0;
}

function describeRun(run) {
  return run ? `${run.result} on ${run.version}${run.date ? ` (${run.date})` : ''}` : 'never run';
}

function capitalise(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
