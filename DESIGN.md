# TraceGuard: design-control traceability for medical device software

**Codegeist 2026 entry.** Category: Apps for Specialized Industries (healthcare / medtech).
Bonus targets: **Rovo agent (primary)**, Atlassian MCP (`rovo:mcp`, cheap: reuses the agent's actions).
Teamwork Graph and Marketplace only if time allows.

> **Rules check (read 4 Dec 2026):** one submission can win at most **one grand prize and one bonus
> prize**, so extra bonus categories only add chances, not money. Grand prizes are **per category**
> (1st/2nd/3rd for Specialized Industries alone). Judging runs 5 Jan – 3 Feb 2027, so the
> install link must keep working until then. The video must not show third-party trademarks
> (logos etc.) without permission.
Deadline: Tue 22 Dec 2026, 3:00 pm EST = **Wed 23 Dec 2026, 01:30 IST**. All dates below are IST.

> "TraceGuard" is a working name. Check that the name is free on the Marketplace and online before the video.

---

## 1. Problem

Teams building medical device software (SaMD) must show, for every release, that:

- every requirement is implemented and verified (IEC 62304 software lifecycle),
- every hazard has risk controls, and every risk control is implemented and verified (ISO 14971),
- any change that touches a risk control is assessed and re-verified before release.

Many of these teams already run this work in Jira and Confluence, but the traceability lives in
spreadsheets or a separate tool, and it is checked by hand at the end. The expensive failure:
a small code change quietly breaks a safety mitigation, and nobody notices because the link between
"this story" and "that risk control" is in someone's head.

**Who it's for:** software leads, QA/RA (quality and regulatory) engineers, and release managers at
small-to-mid medtech companies that use Jira.

**What we say (and don't say):** TraceGuard is *decision support*. It does not make a QMS validated,
and we do not claim FDA, IEC 62304 or HIPAA compliance. The demo uses synthetic data only.

**Existing tools:** Ketryx and several Marketplace traceability apps already build trace matrices.
Our difference: an agent that **explains the safety impact of a change in plain language, with the
context behind it** (who owns the control, which design review decided it, which tests are now stale)
and blocks the release until it is resolved. Name the competitors in the pitch.

---

## 2. The one flow that must work perfectly

1. A developer finishes story `BOLUS-142` "Change dose rounding from 0.1 U to 0.05 U".
2. TraceGuard sees that `BOLUS-142` implements requirement `SRS-031`, which carries risk control
   `RC-12` ("dose is rounded down, never up") for hazard `H-4` ("insulin overdose").
3. The release gate for version `2.3.0` turns **red**: "RC-12 changed after its last passing
   verification (TC-207, run against 2.2.1). Re-run TC-207 and record a change-impact assessment."
4. In Rovo, the user asks *"Is 2.3.0 safe to ship?"*. The agent answers with the blocking items, the
   hazard, the owner of RC-12, and a link to the Confluence design review where the rounding rule was
   decided.
5. The user says *"Draft the change impact assessment"*. The agent creates a Confluence page from a
   template, linked to the Jira issues.
6. TC-207 is marked passed against 2.3.0 → gate turns **green**.

Everything else is secondary. This flow is the video.

---

## 3. Scope

| Priority | Feature |
|---|---|
| **Must** | Demo data loader (one click, so judges can test on their own site) |
| **Must** | Trace engine: build the requirement / hazard / control / test graph from Jira issues and links |
| **Must** | Issue panel: upstream and downstream trace for any issue, plus "safety impact" badge |
| **Must** | Release gate page for a fix version: green / amber / red with reasons |
| **Must** | Rovo agent + actions: `get-trace`, `assess-release`, `find-gaps`, `draft-impact-assessment` |
| **Should** | `rovo:mcp` exposing the same actions to external AI clients (MCP bonus) |
| **Should** | Teamwork Graph reads: owners, linked Confluence design reviews, related people (TWG bonus) |
| **Should** | Trace matrix view (table, exportable as CSV) |
| **Could** | Recompute on Jira events (issue updated / link created) instead of on page load |
| **Could** | Bitbucket PR check ("this PR touches a risk control") |
| **Could** | Marketplace listing submission |
| **Won't** | Real patient data, e-signatures, Part 11 audit trail, document control |

---

## 4. Data model

Design-control items are **ordinary Jira issues**, so they show up in Jira search, in Teamwork Graph
and to Rovo without extra work. The app marks each item's role with an **issue property**
`traceguard.role` (and a matching label for visibility), so it works on any project without admin
setup such as new issue types.

| Role | Example | Key fields (issue property) |
|---|---|---|
| `user-need` | UN-3 "Patient gets a safe bolus suggestion" | |
| `requirement` | SRS-031 "Round dose down to device increment" | `safetyClass` (A/B/C) |
| `hazard` | H-4 "Insulin overdose" | `severity`, `probability` |
| `risk-control` | RC-12 "Dose rounded down, never up" | `ownerAccountId` |
| `test` | TC-207 "Rounding boundary tests" | `lastRun: {version, result, date}` |
| work item | BOLUS-142 (story / bug) | none, ordinary issue |

**Links** (Jira issue link types, created by the loader if missing):

- `UN ← derives ← SRS`  ·  `H ← mitigates ← RC`  ·  `RC ← implemented by ← SRS`
- `SRS ← implements ← work item`  ·  `SRS / RC ← verifies ← TC`

**App storage (Forge SQL):** computed snapshots only, never the source of truth:
`trace_snapshot(project, built_at, json)`, `gate_result(version, status, reasons_json, computed_at)`,
`impact_assessment(work_item, confluence_page_id, created_at)`.

> Decision to confirm: issue property + label (works anywhere) vs. dedicated issue types (looks more
> professional but needs Jira admin setup on the judge's site). Current choice: issue property.

---

## 5. Gate rules (the "non-trivial" part)

A release (fix version) is **red** if any of these holds, **amber** for warnings:

| # | Rule | Level |
|---|---|---|
| G1 | A work item in the version implements a requirement that carries a risk control, and that control's tests were last passed on an *older* version | red |
| G2 | A hazard linked to items in the version has no risk control | red |
| G3 | A requirement in scope has no verifying test | red if safety class C, else amber |
| G4 | A verifying test's last result is `fail` | red |
| G5 | A changed risk control has no change-impact assessment page | amber |
| G6 | A risk control has no owner | amber |

Every reason carries the full path (work item → requirement → control → hazard → test), which is what
the panel, the agent and the video show.

---

## 6. Architecture

```
Jira site ──────────────────────────────────────────────────────────────┐
 issues + links + issue properties (source of truth)                    │
                                                                        ▼
Forge app                                                         Teamwork Graph
 ├─ resolvers / functions                                        (owners, Confluence
 │   ├─ traceEngine   build graph from Jira REST (search + links)  pages, people)
 │   ├─ gateRules     G1–G6 → status + reasons
 │   ├─ seedDemo      creates demo project content
 │   └─ impactDoc     creates Confluence page from template
 ├─ Forge SQL         snapshots + gate results
 ├─ UI (UI Kit)
 │   ├─ jira:issuePanel   "Safety trace" on every issue
 │   └─ jira:projectPage  Release gate + trace matrix + "Load demo data"
 ├─ action ×4         get-trace · assess-release · find-gaps · draft-impact-assessment
 ├─ rovo:agent        "Design Control Analyst" (uses the 4 actions)
 └─ rovo:mcp          exposes the same 4 actions as MCP tools (Preview)
```

**One engine, three faces:** UI, Rovo agent and MCP all call the same `traceEngine` + `gateRules`
functions. That keeps the logic in one place and makes it testable with plain unit tests.

**Products needed on the dev site:** Jira, Confluence, Rovo enabled.

---

## 7. Forge facts checked (4 Dec 2026)

| Item | Status | Notes |
|---|---|---|
| Forge CLI | `npm install -g @forge/cli` | Needs **Node 22.x or 24.x LTS**. Node 26 (installed now) is not listed as supported |
| `rovo:agent`, `action` | available | `action` needs `actionVerb` and `inputs` |
| `rovo:skill` | Preview | optional |
| `rovo:mcp` | Preview | max one per app; external access must be enabled by a site admin; from 5 Jan 2027 needs `app.rovo` |
| Teamwork Graph API | Preview | read with `requestTeamworkGraph`; scopes like `read:graph:issue:jira`, `read:graph:page:confluence`; missing scopes return empty data, no error |
| Forge SQL, Custom Entities, KVS | available | |

**Not checked yet:** exact names and options of `jira:issuePanel` / `jira:projectPage` for the
current UI Kit; how a Forge app writes *into* Teamwork Graph (connector module); Devpost rules on
multiple bonus prizes, team size and pre-existing work (the rules page blocked automated fetching,
so check it in a browser).

---

## 8. Demo dataset: "Bolus Calculator" (fictional)

A fictional mobile app that suggests insulin bolus doses. Project key `BOLUS`. Roughly:
4 user needs, 15 requirements, 6 hazards, 8 risk controls, 14 tests, 20 work items, versions
`2.2.1` (released) and `2.3.0` (in progress). Seeded so that 2.3.0 starts **red** for exactly the
story in section 2, plus one amber warning, so the gate is visibly doing real work.

Confluence: one "Design Review: dose rounding" page (the decision the agent cites) and an
"Impact Assessment" template.

---

## 9. Timeline (IST)

| Dates | Work | Done when |
|---|---|---|
| Fri 4 – Sat 5 Dec | Node 24, `forge login`, dev site with Jira + Confluence + Rovo; `forge create`; hello-world issue panel deployed | panel shows on an issue |
| Sun 6 – Mon 7 | Demo data loader (issues, links, properties, versions) | one click builds the BOLUS data |
| Tue 8 – Thu 10 | Trace engine + gate rules G1–G6 + unit tests; issue panel | panel shows trace and impact badge |
| Fri 11 – Sat 12 | Release gate project page + trace matrix | 2.3.0 shows red with correct reason |
| Sun 13 – Tue 15 | Actions + Rovo agent + Confluence impact page | full flow in section 2 works in Rovo |
| Wed 16 – Thu 17 | `rovo:mcp` + Teamwork Graph reads. **Feature freeze Thu 17, 23:59** | MCP client lists tools; agent cites owner and design review |
| Fri 18 – Sat 19 | Polish UI, empty/error states; install on a **fresh** site using the share link | a stranger can install and follow the README |
| Sun 20 – Mon 21 | Video (< 5 min), Devpost text, architecture image, screenshots | video public on YouTube |
| Tue 22 | Final checks; **submit by 20:00 IST** (deadline is 01:30 IST on 23 Dec) | Devpost shows "submitted" |

If behind: drop Teamwork Graph first (one bonus can be won anyway), then MCP. Never drop the demo loader, the gate rules or the Rovo agent.

---

## 10. Video outline (under 5 min)

1. **0:00–0:40** The problem: one rounding change, one overdose hazard, one missed re-test.
2. **0:40–1:00** Who it's for and what exists today (spreadsheets, Ketryx); what's different.
3. **1:00–3:30** Live: the section 2 flow, end to end, on a real Jira site.
4. **3:30–4:15** Under the hood: one engine, three faces (UI, Rovo, MCP); Teamwork Graph context.
5. **4:15–4:50** Bonus checklist on screen, limits, what's next.

---

## 11. Submission checklist

- [ ] Deploy to the **production** environment, then create the installation link (Forge distribution
      "share" link) + step-by-step judge instructions in README; check it on a second, fresh site
- [ ] Keep the app and link working through the judging period (5 Jan – 3 Feb 2027)
- [ ] Video: no competitor logos or other third-party trademarks; name competitors in text only
- [ ] Judges' path: install → open BOLUS project page → "Load demo data" → follow 5 steps
- [ ] Public YouTube video < 5 min
- [ ] Category: Specialized Industries; bonuses: Rovo agent, MCP, Teamwork Graph (+ Marketplace if done)
- [ ] Explanation of the Forge modules used and how each bonus requirement is met
- [ ] Synthetic-data and "decision support, not compliance" statement

---

## 12. Questions judges will likely ask

- *Why issues + properties instead of a separate database?* Jira stays the source of truth, so Rovo,
  search and Teamwork Graph see the same data; the app only caches computed results.
- *How is this different from a trace matrix tool?* It reasons about **change impact on safety
  controls per release** and explains it, not just lists links.
- *What about regulated use?* Decision support only; a real deployment would sit inside a validated QMS.
- *Does it scale?* Graph build is O(issues + links) per project; snapshots are cached in Forge SQL.
