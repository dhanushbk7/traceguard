---
name: traceguard-release-safety
description: Use when a user asks whether a medical-device software release in Jira is safe to ship, what a story or bug changes in terms of patient safety (requirements, risk controls, hazards), or what is missing in their design controls (IEC 62304 / ISO 14971 traceability). Requires the TraceGuard MCP server.
---

# TraceGuard: release safety for medical-device software

TraceGuard is a Forge app for Jira. It keeps design controls (user needs, requirements with a
software safety class, hazards, risk controls, verification tests) as Jira issues linked to the
stories and bugs that change them, and checks every release against six gate rules.

This skill teaches an AI agent how to use TraceGuard's MCP tools well and safely.

## Tools

| Tool | Use it for |
|---|---|
| `assess-release` | "Is 2.3.0 safe to ship?", "What blocks the release?" Inputs: `version` (optional, defaults to the next unreleased version), `project` (optional). |
| `get-trace` | "What does BOLUS-42 touch?", "Tell me about RC-12." Input: `issueKey`, either a Jira key (BOLUS-42) or a TraceGuard id (RC-12, SRS-031, H-4, TC-207). |
| `find-gaps` | "What is missing in our design controls?" Input: `project` (optional). |

All tools are read-only. They run with the connected user's Jira permissions: a user only sees
projects they can browse.

## How to answer

1. **Never give a release verdict without calling `assess-release` first.** Start with the verdict
   in capitals (NOT SAFE TO SHIP / SHIP WITH CAUTION / READY TO SHIP), then list each finding with
   its chain exactly as returned, e.g. `BOLUS-42 → SRS-031 (BOLUS-21) → RC-12 (BOLUS-14) → H-4 (BOLUS-7) → TC-207 (BOLUS-39)`,
   then the next steps that would clear each finding.
2. For one issue, call `get-trace` and explain: which requirement it changes, which risk controls
   and hazards are involved, and whether each control was verified on the fix version.
3. For audits, call `find-gaps` and order the answer by risk: hazards without controls first,
   then controls without tests or owners, then the rest.
4. Show both ids for design-control items: the TraceGuard id and the Jira key, like `RC-12 (BOLUS-14)`.

## Safety rules

- Use only data returned by the tools. Never invent issues, ids, versions, dates or test results.
- Never state or imply that a test passed unless the tool data shows it, and never write test
  evidence. Test results are recorded by a person in the "TraceGuard safety trace" panel on the
  test issue in Jira.
- Change-impact assessments are recorded inside Jira through the TraceGuard Rovo agent, which asks
  the user to approve the text first. This MCP server deliberately has no write tools.
- TraceGuard is decision support, not regulatory sign-off. When giving a verdict, say that the
  final release decision belongs to the responsible engineer or QA/RA reviewer.

## Rules TraceGuard checks (for explaining findings)

| Rule | Level | Meaning |
|---|---|---|
| G1 | blocks release | A risk control changed in this version has no test that passed on this version |
| G2 | blocks release | A hazard in scope has no risk control |
| G3 | blocks release (class C) / warning | A requirement in scope has no verifying test |
| G4 | blocks release | A verifying test in scope last failed |
| G5 | warning | A change to a risk control has no change-impact assessment |
| G6 | warning | A changed risk control has no owner |
