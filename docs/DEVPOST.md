# Devpost submission: TraceGuard

Answers for the Codegeist 2026 form (submission **1333493**). Last updated: Wed 9 Dec 2026 (IST).
Only describes what is built and verified. Fields marked **(you)** are personal declarations.

**Still open before submitting:** demo video URL, image gallery/thumbnail, eligibility checkboxes,
the final "Submit" step.

---

## Step 1: Manage team

Individual entry. Delete the empty duplicate draft **1333579** yourself.

## Step 2: Project overview (saved on Devpost)

- **Project name:** `TraceGuard: safety-aware release gates for medtech`
- **Elevator pitch:** TraceGuard turns Jira into a safety net for medical-device software: it
  traces every change to the hazards it can cause and blocks a release until the affected risk
  controls are re-verified.
- **Thumbnail (you):** a screenshot of the red release gate (3:2).

## Step 3: Project details

### About the project (Markdown)

```markdown
## Inspiration
Teams that build medical-device software must prove, for every release, that each requirement is
implemented and tested, that every hazard has a risk control, and that any change touching a risk
control was re-verified (IEC 62304 software lifecycle, ISO 14971 risk management). Many of these
teams already plan their work in Jira, but traceability lives in spreadsheets and is checked by hand
at the end. The dangerous failure is small and quiet: a story changes how an insulin dose is
rounded, nobody connects it to the safety rule behind it ("round down, never up"), and last
release's test result is reused.

## What it does
TraceGuard keeps the safety context inside Jira and checks every release:

- **Release gate** (Jira page): for any fix version, **NOT SAFE TO SHIP / SHIP WITH CAUTION /
  READY TO SHIP**, with every finding and the chain behind it, e.g.
  `BOLUS-42 → SRS-031 → RC-12 → H-4 → TC-207`. Six rules: a changed risk control not re-verified on
  this version, a hazard without a control, an untested requirement (blocking for safety class C),
  a failing test, a missing change-impact assessment, a control without an owner.
- **Safety trace on every issue** (shown automatically in the issue's Apps section): whether a story
  touches patient safety, which requirement, risk control and hazard it affects, and whether each
  control is verified on the story's release. On test issues, a person records pass/fail per version.
- **TraceGuard Safety Analyst** (Rovo agent): answers "Is 2.3.0 safe to ship?", explains what any
  issue touches, finds design-control gaps, and drafts change-impact assessments that are recorded
  only after the user approves them (and Rovo's own review card confirms the write).
- **The agent cannot fake evidence.** There is no tool to mark tests as passed; asked to do it, the
  agent refuses and explains how a person records the result.
- **One-click demo** with a fictional insulin-dosing app ("Bolus Calculator", synthetic data), and
  **Reset demo** to run the story again.

## How I built it
- Forge app: UI Kit frontend (Jira global page, issue context and issue panel), Node.js 24 runtime,
  a Rovo agent with four action modules, and a read-only `rovo:mcp` module (Preview).
- Design controls are ordinary Jira issues with a hidden `traceguard` issue property (role, id,
  safety class, last test run, owner). Trace relations are real Jira issue links with six link types
  (derives from, can cause hazard, mitigates, realizes, implements, verifies), so people, Jira search
  and Rovo see the same data. No custom fields or issue types to configure.
- One trace engine in plain JavaScript builds a graph from issues and links in O(issues + links)
  and evaluates the gate rules. The page, the issue sections, the agent's actions and the MCP tools
  all call it, so they never disagree. 46 unit tests, including the actions against a mocked Jira.
- Permissions by design: the UI calls Jira as the signed-in user; Rovo actions run as the app but
  first check the caller's Jira project permissions. No data leaves Atlassian; no app storage.

## Challenges I ran into
- My ISP's DNS refused to resolve the domain Forge serves app frontends from, so every app page hung
  on a loading skeleton. A one-line "hello" page proved it wasn't my code; switching DNS fixed it.
- Rovo agents write Markdown, but Jira comments need Atlassian Document Format, so I wrote a small
  converter (headings, lists, bold, italics) and verified Jira accepts the result.
- Jira only lets people delete their own comments, so "Reset demo" uses a backend resolver that
  removes only the assessment comments TraceGuard itself wrote.
- Keeping every verdict explainable: each finding carries the chain of issues that caused it.

## Accomplishments that I'm proud of
- The full story works end to end on a fresh site installed from the share link: load demo →
  red gate → agent explains → assessment approved and recorded → agent refuses to fake the test →
  a person records the pass → READY TO SHIP → reset.
- The safety line is enforced by design, not only by a prompt: the agent has no tool to record
  test results, and every write needs explicit approval.

## What I learned
- Forge's building blocks (UI Kit, issue properties, Rovo actions, resolvers) are enough to build a
  domain tool without any external backend.
- In safety-critical tools, explainability and "who approved what" matter more than clever AI.

## What's next for TraceGuard
- Bitbucket pull-request checks ("this PR touches a risk control").
- Configurable gate rules per safety class, and an audit export of the trace matrix.
- Change-impact assessments as Confluence pages.

## Disclaimer
TraceGuard is decision support. It does not make a quality management system validated and does not
claim FDA, IEC 62304 or HIPAA compliance. The demo uses synthetic data only.
```

### Built with (tags)

`forge` · `atlassian-forge` · `jira` · `rovo` · `ui-kit` · `javascript` · `node.js` · `react` ·
`rest-api` · `mcp`

### "Try it out" links

- https://github.com/dhanushbk7/traceguard (public)

### Image gallery / Demo video URL **(you)**

Upload screenshots (red gate, safety trace, Rovo verdict, review card, refusal, green gate) and paste
the public YouTube link once the video is uploaded.

## Step 4: Additional info (for judges, not public)

| Field | Answer |
|---|---|
| Submitter type | Individual |
| Country of residence | India |
| Canada province | N/A |
| Organization name | N/A |
| Start date | 2026-12-04 |
| New or existing | New |
| Installation link | from `.local/INSTALL_LINK.txt` (not in the public repo) |
| App ID | `f8acb789-1622-4b59-9811-0c95d4069e68` |
| Category | Apps for Specialized Industries |
| Bonus prize (only one allowed) | Best Agents - Rovo/Assignable agents |
| Marketplace URL | empty |
| Skills question | A lot |
| Likely to use Forge again | Likely |
| AI tools | Claude Code (Anthropic) for planning, writing and testing code, debugging, docs and the demo recording scripts. Rovo is part of the product itself. |
| Eligibility checkboxes | **(you)**, read and tick each one yourself |

### Testing instructions

```text
1. Install TraceGuard on a Jira Cloud site with the installation link (you need to be a Jira admin,
   because the demo loader creates a project and six issue link types). Rovo must be enabled for
   the agent. The two "Manage ... settings" permissions are used ONLY by the demo loader; everything
   else runs as the signed-in user. Details: README, "Why these permissions?".
2. In Jira open Apps -> TraceGuard (on a brand-new site, close Jira's welcome screen / Quickstart).
3. Click "Load demo data" (about one minute): project BOLUS ("Bolus Calculator (demo)"), versions
   2.2.1 and 2.3.0, 45 issues (39 design-control items and 6 stories) and 50 trace links.
4. Release 2.3.0 shows NOT SAFE TO SHIP: risk control RC-12 changed (story "Change dose rounding from
   0.1 U to 0.05 U steps") but its test TC-207 last passed on 2.2.1.
5. Open that story. In the right-hand column open Apps -> "TraceGuard safety trace" (on every issue):
   the chain story -> SRS-031 -> RC-12 -> H-4 and "RC-12: needs re-verification on 2.3.0".
6. Open Rovo chat, switch to the agent "TraceGuard Safety Analyst" and click "Is release 2.3.0 safe
   to ship?".
7. Ask it to draft the change-impact assessment for the rounding story, confirm, and approve Rovo's
   "Please review" card: it is saved as a comment, G5 clears, G1 still blocks. Asking "Can you mark
   TC-207 as passed on 2.3.0?" is refused.
8. Open "[TC-207] Dose rounding boundary tests", open its TraceGuard section, keep 2.3.0 and click
   "Record pass". Back on the TraceGuard page click Refresh: READY TO SHIP.
9. "Reset demo" restores the starting state (test results, assessments and TraceGuard's own
   assessment comments) so you can run it again.
```

### How the project meets the main technology requirement

```text
TraceGuard is a Forge app (UI Kit, Node.js 24 runtime) that integrates with Jira and Rovo:
- jira:globalPage "TraceGuard": release gate, one-click demo loader and Reset demo (with a resolver
  that removes only TraceGuard's own assessment comments).
- jira:issueContext + jira:issuePanel "TraceGuard safety trace": the safety chain of any issue, and
  recording test runs on test issues.
- rovo:agent "TraceGuard Safety Analyst" with four action modules: assess-release, get-trace,
  find-gaps (GET) and record-impact-assessment (CREATE, only after the user approves the text).
- rovo:mcp "TraceGuard" (Preview, not part of the demo): the three read-only actions for external MCP
  clients, plus an open SKILL.md for third-party agents.
- Jira REST APIs: search, issue properties, issue links (six custom link types), comments,
  permission checks, versions and project creation for the demo. UI calls run as the signed-in user;
  Rovo actions run as the app after checking the caller's Jira project permissions.
```

### Why this category

```text
TraceGuard is built for one regulated field: teams developing medical-device software under
IEC 62304 and ISO 14971. It encodes their domain rules (software safety classes, hazards, risk
controls, re-verification after change) instead of generic project tracking: insider knowledge
turned into a tool for experts, which is what Apps for Specialized Industries asks for.
```

### Experience building with Forge

```text
What worked well: UI Kit and requestJira made it quick to build pages that run as the user; issue
properties store structured data without admin setup; Rovo action modules turned the same engine
into agent tools with almost no extra code, and Rovo's built-in review card for CREATE actions gave
a second human approval for free.
What I struggled with: my ISP's DNS blocked the Forge CDN domain, which looked exactly like a broken
app (endless loading skeleton, only "handshake timeout" in the console); the Forge CLI needing
Node 22/24 (I had 26); PowerShell's execution policy blocking npm/forge; major-version approvals
when adding scopes; Rovo replying in Markdown while Jira comments need ADF.
What I would improve: a clear error in the app frame when its assets can't load, and documented
Markdown support (or an ADF helper) for agent output written to Jira.
```
