/**
 * TraceGuard home page (Jira global page).
 *
 * - If the demo project has no TraceGuard data yet: shows a "Load demo data" button that runs the
 *   loader step by step with a progress bar.
 * - Otherwise: shows the release gate (green / amber / red) for the chosen fix version, with every
 *   finding and the chain of issues that explains it.
 *
 * All Jira calls run in the browser as the logged-in user (see ../jiraClient.js).
 * The trace engine is plain JavaScript, so it runs right here in the page too.
 */
import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box,
  Button,
  EmptyState,
  Heading,
  Inline,
  Link,
  Lozenge,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  ModalTitle,
  ModalTransition,
  ProgressBar,
  SectionMessage,
  Select,
  Spinner,
  Stack,
  Strong,
  Text,
} from '@forge/react';

import { invoke } from '@forge/bridge';
import { jira } from '../jiraClient.js';
import { setup, createIssues, createLinks, resetDemo } from '../../demo/loader.js';
import { DEMO_PROJECT } from '../../demo/bolusData.js';
import { fetchProjectIssues } from '../../jira/fetch.js';
import { issuesToGraphInput } from '../../jira/adapter.js';
import { TraceGraph } from '../../engine/graph.js';
import { evaluateRelease } from '../../engine/gate.js';

// Lozenge colours for each gate status ('removed' is red, 'moved' is yellow in Atlassian design).
const STATUS_LOOK = {
  red: { appearance: 'removed', text: 'NOT SAFE TO SHIP' },
  amber: { appearance: 'moved', text: 'SHIP WITH CAUTION' },
  green: { appearance: 'success', text: 'READY TO SHIP' },
};

const App = () => {
  const [graph, setGraph] = useState(null); // TraceGraph once loaded
  const [version, setVersion] = useState(null); // selected fix version name
  const [phase, setPhase] = useState('loading'); // loading | empty | loadingDemo | ready | error
  const [progress, setProgress] = useState({ text: '', value: 0 });
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null); // short success message after a reset

  // Read the project from Jira and build the trace graph.
  async function refresh() {
    setPhase('loading');
    try {
      const project = await jira('GET', `/rest/api/3/project/${DEMO_PROJECT.key}`, undefined, { allow404: true });
      if (!project) return setPhase('empty');
      const issues = await fetchProjectIssues(jira, DEMO_PROJECT.key);
      const { items, edges } = issuesToGraphInput(issues);
      if (!items.some((i) => i.role !== 'work-item')) return setPhase('empty');

      const g = new TraceGraph(items, edges);
      setGraph(g);
      // Default to the newest unreleased version: the one people are about to ship.
      const versions = (project.versions ?? []).filter((v) => !v.archived);
      const next = versions.find((v) => !v.released) ?? versions[versions.length - 1];
      setVersion((current) => current ?? next?.name ?? null);
      setPhase('ready');
    } catch (e) {
      setError(e.message);
      setPhase('error');
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  // Run the three loader steps, updating the progress bar between them.
  async function loadDemo() {
    setPhase('loadingDemo');
    setError(null);
    try {
      setProgress({ text: 'Creating project, versions and link types…', value: 0.1 });
      const ctx = await setup(jira);
      if (!ctx.alreadyLoaded) {
        setProgress({ text: 'Creating requirements, hazards, risk controls and tests…', value: 0.3 });
        const { refToKey } = await createIssues(jira, ctx);
        await createLinks(jira, refToKey, (done, total) =>
          setProgress({ text: `Linking items (${done} of ${total})…`, value: 0.4 + 0.6 * (done / total) }),
        );
      }
      await refresh();
    } catch (e) {
      setError(e.message);
      setPhase('error');
    }
  }

  // Restore the demo's starting state (test runs, assessments, owners) and remove the assessment
  // comments TraceGuard itself wrote. Issues, links and people's own comments are kept.
  async function reset() {
    setPhase('resetting');
    setError(null);
    try {
      setProgress({ text: 'Checking demo issues…', value: 0.1 });
      const { restored } = await resetDemo(jira, (done, total) =>
        setProgress({ text: `Restoring ${done} of ${total} issues…`, value: 0.2 + 0.7 * (done / total) }),
      );
      // The app wrote those comments, so only the app (backend resolver) may delete them.
      setProgress({ text: 'Removing TraceGuard assessment comments…', value: 0.95 });
      const removed = await invoke('deleteAssessmentComments');
      if (removed?.error) throw new Error(removed.error);
      const parts = [];
      if (restored) parts.push(`${restored} issue(s) restored`);
      if (removed?.deleted) parts.push(`${removed.deleted} assessment comment(s) removed`);
      setNotice(parts.length ? `Demo reset: ${parts.join(', ')}.` : 'Demo was already in its starting state.');
      await refresh();
    } catch (e) {
      setError(e.message);
      setPhase('error');
    }
  }

  if (phase === 'loading') return <Spinner label="Loading TraceGuard" />;

  if (phase === 'loadingDemo' || phase === 'resetting') {
    return (
      <Stack space="space.200">
        <Heading size="medium">{phase === 'resetting' ? 'Resetting demo' : 'Loading demo data'}</Heading>
        <ProgressBar value={progress.value} ariaLabel="Demo data progress" />
        <Text>{progress.text}</Text>
      </Stack>
    );
  }

  if (phase === 'error') {
    return (
      <SectionMessage title="Something went wrong" appearance="error">
        <Text>{error}</Text>
        <Button onClick={refresh}>Try again</Button>
      </SectionMessage>
    );
  }

  if (phase === 'empty') {
    return (
      <EmptyState
        header="No design-control data yet"
        description={
          `Load a fictional insulin-dosing app ("${DEMO_PROJECT.name}") with requirements, hazards, ` +
          'risk controls, tests and two releases. It creates a Jira project with the key ' +
          `${DEMO_PROJECT.key}. All data is synthetic.`
        }
        primaryAction={<Button appearance="primary" onClick={loadDemo}>Load demo data</Button>}
      />
    );
  }

  return (
    <Stack space="space.200">
      {notice && (
        <SectionMessage appearance="success">
          <Text>{notice}</Text>
        </SectionMessage>
      )}
      <ReleaseGate graph={graph} version={version} onVersion={setVersion} onRefresh={refresh} onReset={reset} />
    </Stack>
  );
};

/** The release gate for one version: status, scope summary and findings. */
const ReleaseGate = ({ graph, version, onVersion, onRefresh, onReset }) => {
  const [confirmReset, setConfirmReset] = useState(false);
  // Versions come from the work items' fix versions.
  const versions = [...new Set(graph.byRole('work-item').flatMap((w) => w.fixVersions))].sort();
  const result = version ? evaluateRelease(graph, version) : null;
  const look = result ? STATUS_LOOK[result.status] : null;

  return (
    <Stack space="space.300">
      <Inline space="space.200" alignBlock="center" spread="space-between">
        <Heading size="large">TraceGuard release gate</Heading>
        <Inline space="space.100">
          <Button onClick={onRefresh}>Refresh</Button>
          <Button appearance="subtle" onClick={() => setConfirmReset(true)}>
            Reset demo
          </Button>
        </Inline>
      </Inline>

      {/* Ask before resetting: it overwrites recorded test runs and assessments in the demo project. */}
      <ModalTransition>
        {confirmReset && (
          <Modal onClose={() => setConfirmReset(false)}>
            <ModalHeader>
              <ModalTitle>Reset the demo?</ModalTitle>
            </ModalHeader>
            <ModalBody>
              <Text>
                This puts the {DEMO_PROJECT.key} demo project back to its starting state: test results go back
                to their original runs, recorded impact assessments are cleared and the assessment comments
                TraceGuard wrote are removed, so release 2.3.0 is NOT SAFE TO SHIP again. Issues, links and
                people's own comments are kept.
              </Text>
            </ModalBody>
            <ModalFooter>
              <Button appearance="subtle" onClick={() => setConfirmReset(false)}>
                Cancel
              </Button>
              <Button
                appearance="warning"
                onClick={() => {
                  setConfirmReset(false);
                  onReset();
                }}
              >
                Reset demo
              </Button>
            </ModalFooter>
          </Modal>
        )}
      </ModalTransition>

      <Box xcss={{ maxWidth: '240px' }}>
        <Select
          inputId="version"
          options={versions.map((v) => ({ label: v, value: v }))}
          value={version ? { label: version, value: version } : null}
          onChange={(option) => onVersion(option.value)}
          placeholder="Choose a version"
        />
      </Box>

      {result && (
        <Stack space="space.200">
          <Inline space="space.100" alignBlock="center">
            <Text>
              <Strong>Version {result.version}</Strong>
            </Text>
            <Lozenge appearance={look.appearance} isBold>
              {look.text}
            </Lozenge>
          </Inline>
          <Text>
            In scope: {result.scope.workItems.length} work items, {result.scope.requirements.length} requirements,{' '}
            {result.scope.controls.length} changed risk controls, {result.scope.hazards.length} hazards.
          </Text>

          {result.findings.length === 0 && (
            <SectionMessage appearance="success" title="All checks passed">
              <Text>Every changed risk control was verified on this version.</Text>
            </SectionMessage>
          )}

          {result.findings.map((f, i) => (
            <SectionMessage
              key={i}
              appearance={f.level === 'red' ? 'error' : 'warning'}
              title={`${f.rule} · ${f.level === 'red' ? 'Blocks release' : 'Warning'}`}
            >
              <Text>{f.message}</Text>
              <Inline space="space.100" shouldWrap>
                {f.path.map((key, j) => (
                  <Text key={key + j}>
                    {j > 0 ? '→ ' : ''}
                    <Link href={`/browse/${key}`}>{label(graph, key)}</Link>
                  </Text>
                ))}
              </Inline>
            </SectionMessage>
          ))}
        </Stack>
      )}
    </Stack>
  );
};

// "SRS-031 (BOLUS-17)" for design-control items, just the key for work items.
function label(graph, key) {
  const ref = graph.get(key)?.ref;
  return ref && ref !== key ? `${ref} (${key})` : key;
}

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
