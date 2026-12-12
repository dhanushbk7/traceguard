# "How I built TraceGuard": 15-minute YouTube video script

A longer video for YouTube (not for judging: Devpost only reviews the first 5 minutes of the demo
video). You talk to the camera; the screen shows code, diagrams and the real app.

- **Length:** about 15 minutes (about 1,950 spoken words at a calm pace).
- **Format:** same as the demo: screen full size, your face small in the corner. The intro, the
  "lessons" chapter and the ending are face full screen.
- **Recording:** record each chapter as its own clip (Windows **Camera** app or Clipchamp webcam). If
  you make a mistake, pause, then say the sentence again; the pause makes it easy to cut.
- **Honesty rules** (same as the Devpost entry): say that you used Claude Code; never say
  "compliant", "certified" or "verified for IEC 62304"; say "decision support".
- The lines are a guide, not a text to read word by word. Say them your way.

| # | Chapter | Starts at | Length |
|---|---|---|---|
| 0 | Opening (trailer + hello) | 0:00 | 0:45 |
| 1 | The idea: why medtech traceability | 0:45 | 1:30 |
| 2 | Planning before coding | 2:15 | 1:30 |
| 3 | Setting up Forge (and the first problems) | 3:45 | 1:30 |
| 4 | The data model: Jira issues, properties and links | 5:15 | 1:45 |
| 5 | The trace engine and the six rules | 7:00 | 2:00 |
| 6 | The UI: release gate and safety trace | 9:00 | 1:30 |
| 7 | The Rovo agent and its safety line | 10:30 | 2:00 |
| 8 | Testing, the demo loader and the DNS bug | 12:30 | 1:15 |
| 9 | Lessons and what's next | 13:45 | 0:45 |
| 10 | Thank you | 14:30 | 0:30 |

---

## 0 · Opening (0:00–0:45)

**Screen:** the Gemini trailer (first 0:00–0:04 and 0:16–0:20 only: the logo shots. The middle shows
an invented interface and the words "IEC 62304 compliance verified", which TraceGuard must not claim).
Then your face, full screen.

> "Hi, I'm Dhanush, an M.Tech computer science student from India.
> A few days ago I submitted TraceGuard to Atlassian Codegeist 2026. It's a Forge app that stops a
> medical-device software release when a change touches patient safety and nobody has re-tested it.
> In this video I'll show you how I built it, step by step: the idea, the plan, the code, the
> mistakes, and what I learned. If you want to build your own Forge app, this is for you."

---

## 1 · The idea: why medtech traceability (0:45–2:15)

**Screen:** Codegeist page (categories) → a simple slide: *story → requirement → risk control →
hazard → test*.

> "Codegeist has three categories. I picked 'Apps for Specialized Industries', because I wanted to
> solve a real problem for experts, not build another to-do app.
> In healthcare, software that runs medical devices follows strict rules: IEC 62304 for the software
> lifecycle and ISO 14971 for risk management. The core idea is traceability. Every hazard, like an
> insulin overdose, needs a risk control, like 'always round the dose down'. Every control needs a
> requirement and a test. And if you change anything that touches a control, you must test it again
> before you release.
> Many teams already plan their work in Jira, but the traceability lives in spreadsheets, checked by
> hand at the end. So the dangerous mistake is quiet: someone changes the rounding code, nobody
> connects it to the safety rule, and last release's test result gets reused.
> So my idea was: keep the safety chain inside Jira, and let the release itself say 'stop'."

---

## 2 · Planning before coding (2:15–3:45)

**Screen:** `DESIGN.md` scrolling (problem, "the one flow that must work", scope) → the Codegeist
rules page → `git log` timeline.

> "Before writing code, I wrote a design document. The most useful part is one section: 'the one flow
> that must work perfectly'. A story changes dose rounding, the release gate turns red, the Rovo agent
> explains why, it drafts an impact assessment, a person re-runs the test, and the gate turns green.
> Everything else was secondary. That one flow became the demo.
> I also read the hackathon rules carefully. Two things changed my plan: one project can win only one
> bonus prize, so I focused on the Rovo agent bonus; and judging runs until February, so my install
> link must keep working for weeks.
> And I was honest about scope. TraceGuard is decision support. It doesn't make anyone compliant, and
> the demo uses only fictional data.
> I built it with Claude Code, an AI coding assistant, as my pair programmer. I made the decisions
> and tested every step, and it helped me write and debug the code much faster. The first version was
> working on day one, on the 4th of December."

---

## 3 · Setting up Forge, and the first problems (3:45–5:15)

**Screen:** terminal: `node -v`, `npm install -g @forge/cli`, `forge login`, `forge create`,
`forge deploy`, `forge install` → the Developer Console with the TraceGuard app.

> "Forge is Atlassian's platform for apps. Your code runs on Atlassian's cloud, so there is no server
> for me to host, and the data never leaves Atlassian. That matters a lot for healthcare.
> Setup should take ten minutes. For me it took much longer.
> First, I had Node 26, but the Forge CLI needed Node 22 or 24, so I switched versions with nvm.
> Then PowerShell refused to run npm and forge scripts because of its execution policy; one setting
> fixed that. Then I created the app in the Developer Console, logged in with an API token, and ran
> forge deploy and forge install on my free Jira test site.
> Small tip: every time you add a new permission, Forge treats it as a major version, and you must
> approve it again on the site. So plan your permissions early."

---

## 4 · The data model: Jira issues, properties and links (5:15–7:00)

**Screen:** `src/jira/schema.js` → a Jira issue with its links → diagram of the six link types.

> "The most important design decision: where does the safety data live?
> I didn't want admins to create custom fields or issue types before they can try the app. So every
> design-control item, like a requirement, a hazard, a risk control or a test, is just a normal Jira
> issue. TraceGuard stores its extra data in a hidden issue property: the role, the ID like RC-12, the
> safety class, the owner, and the last test run.
> The relations are real Jira issue links, with six link types: derives from, can cause hazard,
> mitigates, realizes, implements, and verifies.
> Why real links? Because then people, Jira search, and Rovo all see the same data. Nothing is hidden
> in a private database. In fact, TraceGuard has no storage of its own at all.
> This file, schema dot js, is the whole data model in about thirty lines. And the adapter turns the
> Jira JSON into a clean graph that the rest of the app can use."

---

## 5 · The trace engine and the six rules (7:00–9:00)

**Screen:** `src/engine/graph.js` → `src/engine/gate.js` (the rules) → the red gate with the chain
`BOLUS-42 → SRS-031 → RC-12 → H-4 → TC-207`.

> "The heart of TraceGuard is the trace engine. It's plain JavaScript, with no Forge code inside, so I
> can test it on my laptop.
> First, it builds a graph from the issues and links. That is fast: it touches each issue and each
> link once.
> Then the release gate checks six rules. G1, the most important: a risk control changed in this
> release but was not re-verified on this exact version. That blocks the release. The others: a
> hazard without a control, a requirement without a test, which blocks for safety class C, a failing
> test, a change without an impact assessment, and a control without an owner.
> The key idea is explainability. Every finding carries the chain that caused it. So the gate doesn't
> just say 'red'; it says: this story changes this requirement, which builds this risk control,
> which protects against this hazard, and this test is the one that proves it.
> And because the page, the issue panel, the agent and the MCP tools all call the same engine, they
> can never disagree with each other."

---

## 6 · The UI: release gate and safety trace (9:00–10:30)

**Screen:** `manifest.yml` modules → the TraceGuard page (red gate) → a story with the safety trace
in its details column → recording a pass on TC-207.

> "For the interface I used Forge UI Kit. It gives you Atlassian's own components, so the app looks
> like part of Jira.
> There are three places. The TraceGuard page is the release gate: pick a version and see the verdict.
> The safety trace appears on every issue. At first it was an issue panel that you had to open from
> the Apps menu. Then I moved it into the issue context, so it shows up automatically in the details
> column. A developer sees 'touches patient safety' without clicking anything.
> And on a test issue, a person records pass or fail for a version.
> One more decision: these screens call Jira as the signed-in user. So Jira still checks that
> person's permissions. The app never shows you something you're not allowed to see."

---

## 7 · The Rovo agent and its safety line (10:30–12:30)

**Screen:** `manifest.yml` agent and actions → `src/agent/prompt.txt` → the demo clips: verdict, draft,
review card, refusal.

> "Now the part I'm most proud of: the Rovo agent, TraceGuard Safety Analyst.
> An agent in Forge is a prompt plus actions. My agent has four actions. Three only read: assess a
> release, get the trace of an issue, and find gaps. They call the same engine, so the agent's answer
> is the same as the page.
> The fourth action writes: it records a change-impact assessment as a comment. And here I added two
> layers of safety. First, the agent drafts the text and asks you to review it. Second, because it's a
> CREATE action, Rovo shows its own review card before anything is saved.
> And the most important design choice: there is no action to mark a test as passed. Test results are
> evidence. If you ask the agent to do it, it refuses and tells you how a person records the result.
> That safety line is not only in the prompt. The tool simply doesn't exist.
> Two technical problems here. The agent writes Markdown, but Jira comments need Atlassian Document
> Format, so I wrote a small converter. And actions run as the app, so they first check that the
> person asking has permission on that Jira project.
> I also exposed the three read-only actions through Atlassian's MCP server, so tools like Claude
> could use them. The write action is left out on purpose, because outside Rovo I can't guarantee a
> person approves it."

---

## 8 · Testing, the demo loader and the DNS bug (12:30–13:45)

**Screen:** terminal: `npm test` (46 tests pass) → "Load demo data" button → the loading skeleton →
the "hello" test page.

> "I wrote 46 unit tests, for the engine, the rules, the adapter, the Markdown converter and the
> actions, with a fake Jira.
> For the judges, I built a one-click demo loader. It creates the Bolus Calculator project, two
> versions, forty-five issues and fifty links in about a minute. And Reset demo puts everything back,
> so you can run the story again.
> Now my favourite bug. One day, every app page was stuck on a loading skeleton. No error, just a
> 'handshake timeout'. I thought my code was broken. So I deployed a page that only said 'hello', and
> it also hung. So it wasn't my code. The real problem: my internet provider's DNS couldn't find the
> domain Forge loads app pages from. I changed my DNS, and everything worked.
> Lesson: when something looks impossible, make the smallest possible test."

---

## 9 · Lessons and what's next (13:45–14:30)

**Screen:** your face, full screen.

> "Three things I learned.
> One: write down the one flow that must work, and protect it.
> Two: in safety tools, explaining 'why' and 'who approved what' matters more than clever AI.
> Three: Forge gives you a lot for free, like hosting, permissions and Rovo, so you can focus on the
> problem.
> Next, I'd like to add Bitbucket pull-request checks, gate rules per safety class, and an export of
> the trace matrix for audits."

---

## 10 · Thank you (14:30–15:00)

**Screen:** face, then the "Thank you" end card with the GitHub link.

> "The code is open on GitHub, link in the description, and the five-minute demo is linked too.
> Thank you to Atlassian and the Codegeist team for this opportunity, and thanks for watching. If this
> helped you, leave a comment and tell me what you're building."

---

## What I prepare vs what you record

| Part | Who |
|---|---|
| Talking (all chapters), face camera | **You** |
| Code walkthrough screens, diagrams, timeline, test run, terminal | Me (generated from the real repository) |
| App screens | Re-used from the demo recordings |
| Developer Console and `forge` commands | Me, or you if a sign-in is needed |
| Gemini trailer (logo shots only) | Already provided |
| Joining, captions, chapters, thumbnail, YouTube description | Me |
