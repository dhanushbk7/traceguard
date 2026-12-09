# Devpost submission draft: TraceGuard

Paste-ready answers for the Codegeist 2026 form (submission **1333493**).
Last updated: Fri 4 Dec 2026 (IST).

**Rules for this file:** only describe what is built and working. Anything not built yet is marked
`TODO`; replace it before submitting. Fields marked **(you)** are personal; fill them yourself.

**Status:** draft. Video, installation link and the Rovo agent are not done yet.

---

## Step 1: Manage team **(you)**

- Add your teammate if you are entering as a team (no team size limit in the rules).
- You have **two** empty drafts: 1333493 and 1333579. Keep **1333493** and delete the other one
  yourself, so judges never see an empty duplicate.

## Step 2: Project overview

**Project name** (max 60): `TraceGuard: safety-aware release gates for medtech`

**Elevator pitch** (max 200):

> TraceGuard turns Jira into a safety net for medical-device software: it traces every change to
> the hazards it can cause and blocks a release until the affected risk controls are re-verified.

(190 characters.)

**Thumbnail:** TODO, screenshot of the red release gate (3:2, e.g. 1500×1000).

## Step 3: Project details

### About the project (Markdown)

> TODO before submitting: add the Rovo agent section and the final screenshots; re-read against
> what the video shows.

```markdown
## Inspiration
Teams that build medical-device software must prove, for every release, that each requirement is
implemented and tested, that every hazard has a risk control, and that any change touching a risk
control was re-verified (IEC 62304, ISO 14971). Many of these teams already plan their work in Jira,
but the traceability lives in spreadsheets and is checked by hand at the end. The dangerous failure
is small and quiet: a story changes how an insulin dose is rounded, nobody connects it to the safety
control behind that rule, and the old test result is reused.

## What it does
TraceGuard keeps the safety context inside Jira and checks it continuously:

- **Release gate** (Jira page): for any fix version, a green / amber / red verdict with every finding
  and the full chain behind it, e.g. `BOLUS-42 → SRS-031 → RC-12 → H-4 → TC-207`.
  Six rules: changed risk control not re-verified on this version, hazard without a control,
  untested requirement (red for safety class C), failing test, missing change-impact assessment,
  control without an owner.
- **Safety trace panel** (on every issue): shows whether a story touches patient safety, which
  requirement, risk control and hazard it affects, and whether each control is verified on the
  story's release. On test issues you record a pass or fail for a version, and the gate updates.
- **One-click demo data**: a fictional insulin-dosing app ("Bolus Calculator") with 45 linked
  design-control items and two releases, so anyone can try it in a minute. All data is synthetic.

## How we built it
- Forge app, UI Kit frontend, Node.js 24 runtime.
- Design-control items are ordinary Jira issues with a hidden `traceguard` issue property (role,
  safety class, last test run). Trace relations are real Jira issue links with six link types
  (derives, can cause hazard, mitigates, realizes, implements, verifies), so people, Jira search and
  Rovo all see the same data. No admin setup such as custom fields or issue types is needed.
- A small trace engine in plain JavaScript builds a graph from the issues and links (O(issues +
  links)) and evaluates the gate rules. The same engine powers the page and the panel, and is covered
  by 24 unit tests.
- All Jira calls run as the signed-in user (`requestJira`), so Jira's own permissions apply.

## Challenges we ran into
- Our home router's DNS refused to resolve the domain Forge serves app frontends from, so every app
  page hung on loading bars. A minimal "hello" page proved it wasn't our code; switching DNS fixed it.
- Jira lists every link on both issues it connects; reading only the outward side gives exactly one
  edge per link.
- Keeping the gate explainable: every finding carries the path of issue keys that caused it.

## Accomplishments that we're proud of
TODO

## What we learned
TODO

## What's next for TraceGuard
TODO (e.g. Bitbucket pull-request checks, configurable rules per safety class, audit export)

## Disclaimer
TraceGuard is decision support. It does not make a quality management system validated and does not
claim FDA, IEC 62304 or HIPAA compliance. The demo uses synthetic data only.
```

### Built with (tags)

`forge` · `atlassian-forge` · `jira` · `ui-kit` · `javascript` · `node.js` · `rest-api` ·
`rovo` (TODO: only once the agent exists) · `confluence` (TODO: only once the impact-assessment page exists)

### "Try it out" links

- Source: https://github.com/dhanushbk7/traceguard (private now; **make it public or remove the link**
  before submitting; judges can't open a private repo)

### Image gallery

TODO: release gate (red), issue panel on BOLUS-42, test run recorded, gate amber/green, Rovo agent.

### Demo video URL

TODO: public YouTube link, under 5 minutes (outline in DESIGN.md section 10).

## Step 4: Additional info (for judges, not public)

| Field | Answer |
|---|---|
| Submitter type | **(you)** Individual or Team |
| Country of residence | **(you)** |
| Canada province | N/A |
| Organization name | N/A |
| Start date | 2026-12-04 |
| New or existing | **New** |
| Installation link | TODO: deploy to production, then create the share link (Developer Console → Distribution) |
| App ID | `f8acb789-1622-4b59-9811-0c95d4069e68` (check it matches the Developer Console) |
| Category | **Apps for Specialized Industries** |
| Bonus prize (only one allowed) | **Best Agents - Rovo/Assignable agents** (TODO: only once the agent is built) |
| Marketplace URL | leave empty |
| Skills question | **(you)** |
| Likely to use Forge again | **(you)** |
| Eligibility checkboxes | **(you)**, read each one |

### Testing instructions

```text
1. Install TraceGuard on a Jira Cloud site using the installation link (you need to be a Jira admin,
   because the demo loader creates a project and six issue link types). Rovo must be enabled on
   the site for the agent. The two "Manage ... settings" permissions are used ONLY by the demo
   loader (creating the BOLUS project, its versions and the link types); everything else runs as
   the signed-in user. Details: README, "Why these permissions?".
2. In Jira, open Apps → TraceGuard.
3. Click "Load demo data". It creates the project BOLUS ("Bolus Calculator (demo)") with versions
   2.2.1 and 2.3.0, 45 issues (39 design-control items and 6 stories) and 50 trace links. This takes about one minute.
4. The release gate for 2.3.0 shows NOT SAFE TO SHIP: risk control RC-12 changed (story "Change dose
   rounding from 0.1 U to 0.05 U steps") but its test TC-207 last passed on 2.2.1.
5. Open that story. In the right-hand column open Apps → "TraceGuard safety trace" (shown on every
   issue automatically) to see the chain story → SRS-031 → RC-12 → H-4 and "RC-12: needs
   re-verification on 2.3.0".
6. Open Rovo chat, choose the agent "TraceGuard Safety Analyst" (Browse agents → search
   "TraceGuard") and click "Is release 2.3.0 safe to ship?".
7. Ask it to draft the change-impact assessment for the rounding story, confirm the draft and
   approve Rovo's "Please review" card. It is saved as a comment on the story; G5 clears, G1 still
   blocks. Asking "Can you mark TC-207 as passed?" is refused: test results are recorded by people.
8. Open "[TC-207] Dose rounding boundary tests", open its TraceGuard section, pick 2.3.0 and click
   "Record pass". Back on the TraceGuard page click Refresh: READY TO SHIP.
9. "Reset demo" on the TraceGuard page restores the starting state at any time (nothing is deleted).
```

### How the project meets the main technology requirement

```text
TraceGuard is a Forge app (UI Kit, Node.js 24 runtime) that integrates with Jira and Rovo:
- jira:globalPage "TraceGuard": the release gate, the one-click demo loader and Reset demo.
- jira:issueContext + jira:issuePanel "TraceGuard safety trace": the safety chain of any issue
  (shown automatically in every issue's details column) and recording test runs on test issues.
- rovo:agent "TraceGuard Safety Analyst" with four action modules: assess-release, get-trace and
  find-gaps (GET) and record-impact-assessment (CREATE, only after the user approves the text).
- rovo:mcp "TraceGuard" (Preview, not part of the demo): the three read-only actions as tools for
  external MCP clients, plus an
  open SKILL.md for third-party agents.
- Jira REST APIs: issue search, issue properties (traceguard metadata), issue links with six
  custom link types, comments, permission checks, and versions/project creation for the demo.
  The page and panels call Jira as the signed-in user; Rovo actions run as the app after checking
  the caller's Jira project permissions.
```

### Why this category

```text
TraceGuard is built for one regulated field: teams developing medical-device software under
IEC 62304 and ISO 14971. It encodes their domain rules (software safety classes, hazards, risk
controls, re-verification after change) instead of generic project tracking, which is what the
Specialized Industries category asks for: insider knowledge turned into a tool for experts.
```

### Experience building with Forge

```text
What worked well: UI Kit and requestJira made it quick to build pages that run as the user, and
issue properties let us store structured data without asking admins to add fields.
What we struggled with: our ISP's DNS blocked the Forge CDN domain, which looked exactly like a
broken app (endless loading skeleton, only a "handshake timeout" in the console); the Forge CLI
needing Node 22/24 (we had 26); PowerShell's execution policy blocking npm and forge; and learning
that adding scopes needs a major-version approval on deploy.
What we would improve: a clearer error in the app frame when its assets can't load.
```

### AI tools used **(you, answer honestly)**

The form asks this directly. Answer truthfully about the tools you used (for example, Claude Code for
planning, code and debugging).
