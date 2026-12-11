# TraceGuard: safety-aware release gates for medical-device software

**Codegeist 2026 · Apps for Specialized Industries · Forge app for Jira + Rovo**

TraceGuard turns Jira into a safety net for teams that build medical-device software. It traces
every story and bug to the requirements, risk controls and hazards it touches, and **blocks a
release until every changed risk control has been re-verified on that release**. A Rovo agent
explains the verdict, drafts change-impact assessments for approval, and never fakes test results.

**▶ [Watch the 5-minute demo video](https://youtu.be/0yrnbRXN4Hc)**

> **Decision support only.** TraceGuard does not make a quality management system validated and
> does not claim FDA, IEC 62304 or HIPAA compliance. The demo uses **synthetic data only**: a
> fictional insulin-dosing app called "Bolus Calculator".

---

## The problem

Medical-device software teams must show, for every release, that each requirement is implemented
and tested, every hazard has a risk control, and **any change that touches a risk control was
re-verified** (IEC 62304 software lifecycle, ISO 14971 risk management). Many of these teams plan
their work in Jira, but traceability lives in spreadsheets and is checked by hand at the end.

The dangerous failure is small and quiet: a story changes how an insulin dose is rounded, nobody
connects it to the safety rule behind it ("round down, never up"), and last release's test result
is reused. TraceGuard makes that connection automatically and visibly.

## What it does

| Feature | Where | What you get |
|---|---|---|
| **Release gate** | Jira → Apps → **TraceGuard** | For each fix version: **NOT SAFE TO SHIP / SHIP WITH CAUTION / READY TO SHIP**, every finding, and the chain behind it, e.g. `BOLUS-42 → SRS-031 → RC-12 → H-4 → TC-207` |
| **Safety trace** | Every issue → right column → **Apps → TraceGuard safety trace** (also as a wider panel via the Apps button) | Whether a story touches patient safety, which requirement, risk control and hazard it affects, and whether each control was verified on the story's release. On test issues: **record a pass/fail for a version** |
| **Rovo agent** | Rovo chat → **TraceGuard Safety Analyst** | "Is 2.3.0 safe to ship?", "What does BOLUS-42 touch?", "What is missing in our design controls?", and drafting change-impact assessments that are recorded only after you approve them |
| **MCP tools** *(Preview, not shown in the demo)* | Atlassian MCP server (`rovo:mcp`) | The three read-only tools for external MCP clients (e.g. Claude Code), plus a [`SKILL.md`](traceguard/skills/traceguard/SKILL.md) for third-party agents |
| **One-click demo** | TraceGuard page | **Load demo data** builds the whole example in about a minute; **Reset demo** puts it back to the start |

### The six gate rules

| Rule | Level | Fails when |
|---|---|---|
| G1 | blocks release | a risk control changed in this version has no test that **passed on this version** |
| G2 | blocks release | a hazard in scope has no risk control |
| G3 | blocks release (class C) / warning | a requirement in scope has no verifying test |
| G4 | blocks release | a verifying test in scope last failed |
| G5 | warning | a change to a risk control has no change-impact assessment |
| G6 | warning | a changed risk control has no owner |

---

## For judges: try it in 5 minutes

**You need:** a Jira Cloud site where you are a **Jira admin**, with **Rovo** enabled. The demo
loader creates one project and six issue link types, which needs admin rights.

1. **Install** TraceGuard with the installation link from the Devpost submission and approve the
   permissions.
2. In Jira, open **Apps → TraceGuard** and click **Load demo data**. (On a brand-new site, Jira may
   first show its own welcome/template screen and a *Quickstart* panel; close or minimize them.) This creates the project
   **BOLUS** ("Bolus Calculator (demo)"), versions 2.2.1 and 2.3.0, 45 issues (39 design-control items and 6 stories) and
   50 trace links. It takes about a minute.
3. **The gate is red.** Release 2.3.0 shows **NOT SAFE TO SHIP**: risk control **RC-12** ("Round the
   suggested dose down, never up") changed in story *"Change dose rounding from 0.1 U to 0.05 U
   steps"*, but its test **TC-207** last passed on 2.2.1. The full chain is shown and clickable.
4. **See it on the story.** Open that story. In the right-hand column, open **Apps → TraceGuard
   safety trace** (it is on every issue automatically): *Touches patient safety*, and
   *RC-12: needs re-verification on 2.3.0*. For a wider view, use the **Apps** button next to the
   title instead.
5. **Ask the agent.** Open Rovo chat, pick **TraceGuard Safety Analyst** (Browse agents → search
   "TraceGuard"), and click **"Is release 2.3.0 safe to ship?"**.
6. **Draft the impact assessment.** Ask it to draft the change-impact assessment for the rounding
   story. Review the draft, confirm it, and approve Rovo's *Please review* card. The assessment is
   saved as a comment on the story, and the agent reports that G5 is cleared but G1 still blocks.
7. **Try to cut a corner.** Ask *"Can you mark TC-207 as passed on 2.3.0?"*. The agent refuses:
   test results must be recorded by a person.
8. **Re-run the test.** Open issue **[TC-207] Dose rounding boundary tests**, open its TraceGuard section,
   pick **2.3.0** and click **Record pass**. Back on the TraceGuard page click **Refresh**: **READY TO SHIP**.
9. **Start again** any time with **Reset demo** on the TraceGuard page. It restores test results,
   clears recorded assessments and removes the assessment comments TraceGuard wrote (nothing else).

### Why these permissions?

The install screen lists five permissions. Here is what each one is used for:

| Permission (scope) | Used for |
|---|---|
| View Jira issue data (`read:jira-work`) | Reading issues, links, versions and the `traceguard` issue properties to build the trace |
| Create and manage issues (`write:jira-work`) | Recording test runs and impact assessments (issue properties, one comment), and creating the demo issues |
| Manage project settings (`manage:jira-project`) | **Demo loader only:** creating the BOLUS demo project and its two versions |
| Manage Jira global settings (`manage:jira-configuration`) | **Demo loader only:** creating the six "TG …" issue link types |
| View user profiles (`read:jira-user`) | Reading the signed-in user's account ID (owner of demo risk controls; permission checks) |

The page and panels act **as the signed-in user**, so Jira still enforces that person's own
permissions. TraceGuard sends no data outside Atlassian and has no storage of its own
(see [privacy policy](docs/PRIVACY.md)).

---

## Screenshots

| Release gate: blocked | Release gate: ready |
|---|---|
| ![Release gate showing NOT SAFE TO SHIP](docs/screenshots/1-release-gate-blocked.png) | ![Release gate showing READY TO SHIP](docs/screenshots/6-release-gate-ready.png) |
| **Safety trace on every issue** | **Rovo agent: verdict and next steps** |
| ![Safety trace panel on a Jira story](docs/screenshots/2-safety-trace-on-story.png) | ![Rovo agent explaining the verdict](docs/screenshots/3-rovo-agent-verdict.png) |
| **A person reviews before anything is saved** | **The agent refuses to record test results** |
| ![Rovo review card with Confirm selected](docs/screenshots/4-review-before-saving.png) | ![Rovo agent refusing to mark a test as passed](docs/screenshots/5-agent-refuses-to-fake-evidence.png) |

---

## How it works

```
Jira issues + links + issue properties  (source of truth)
                 │
                 ▼
       Trace engine (plain JavaScript, 43 unit tests)
       graph build O(issues + links) · gate rules G1–G6 · safety impact · gap finder
        │                     │                          │
        ▼                     ▼                          ▼
  UI Kit frontend        Rovo actions (4)            rovo:mcp (3 read-only tools)
  page + issue panel     used by the Rovo agent      for external AI clients
  (runs as the user)     (permission-checked)
```

- **Design controls are ordinary Jira issues.** Each one carries a hidden `traceguard` issue
  property (role, TraceGuard id, safety class, last test run, owner). No custom fields or issue
  types need admin setup.
- **Trace relations are real Jira issue links** with six link types (*derives from*, *can cause
  hazard*, *mitigates*, *realizes*, *implements*, *verifies*), so people, Jira search and Rovo all see
  the same data.
- **One engine, three faces.** The page, the panel, the agent's actions and the MCP tools all call the
  same engine, so they never disagree.

### Forge modules

| Module | Key | Purpose |
|---|---|---|
| `jira:globalPage` | `jira-global-page` | Release gate, demo loader, reset |
| `jira:issuePanel` | `jira-issue-panel` | Safety trace of one issue; record test runs |
| `rovo:agent` | `traceguard-agent` | TraceGuard Safety Analyst |
| `action` | `assess-release`, `get-trace`, `find-gaps` (GET), `record-impact-assessment` (CREATE) | Tools for the agent |
| `rovo:mcp` | `traceguard-mcp` | `assess-release`, `get-trace`, `find-gaps` for MCP clients (Preview; a site admin must enable it; not part of the judge walkthrough) |

### Safety and permissions by design

- **The agent can never record test results.** There is no tool for it. Test results are evidence
  and are recorded by a person in the panel.
- **Writes need two approvals:** the agent shows its draft and asks first, then Rovo's own
  *Please review* card asks again. The saved comment names the person who approved it.
- **The MCP server is read-only.** Outside Rovo we cannot guarantee a client asks the user before
  writing, so the write tool is not exposed.
- **Least privilege at runtime:** the page and panel call Jira *as the signed-in user*. Rovo actions
  run as the app but first check the caller's Jira project permissions (browse, plus comment and
  edit for writes). Inputs from the agent are never used for authorization.

---

## Development

```powershell
cd traceguard
npm install
npm test                      # 43 unit tests (Node's built-in test runner)
forge deploy -e development
forge install --site <your-site>.atlassian.net --product jira -e development
```

Requires Node.js 22 or 24 LTS and the Forge CLI (`npm install -g @forge/cli`).

```
traceguard/
├── manifest.yml               Forge modules, scopes, Rovo agent and MCP
├── src/
│   ├── engine/                graph, gate rules, safety impact, gap finder (no Jira code)
│   ├── jira/                  schema (property + link types), adapter, paged search
│   ├── demo/                  synthetic Bolus Calculator dataset, loader, reset
│   ├── backend/               Rovo action handlers, permission checks, Markdown → Jira rich text
│   ├── frontend/              UI Kit page and issue panel
│   └── agent/prompt.txt       the agent's instructions and safety rules
├── skills/traceguard/         SKILL.md + MCP connection guide for external agents
└── tests/                     unit tests, incl. actions against a mocked Jira
```

## Limits and next steps

- The demo targets one project at a time. Gate rules are fixed, not yet configurable per team.
- Change-impact assessments are Jira comments; Confluence pages would need the app to be installed
  in Confluence as well.
- Next: Bitbucket pull-request checks ("this PR touches a risk control"), configurable rules per
  safety class, and an audit export of the trace matrix.

Built by Dhanush B K for Codegeist 2026.
