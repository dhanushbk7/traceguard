# TraceGuard demo video: script and shot list

**Target length: 4:30** (hard limit 5:00; judges stop at 5:00). Spoken words: about 520, at a calm
pace of ~130 words per minute. Times below are for the **edited** video: cut out every wait for Jira
or Rovo (agent replies take 10–20 s).

Recorded on **traceguard-demo.atlassian.net** (production install, same as judges get).

---

## Before you record (10 minutes)

- [ ] **DNS:** Wi-Fi still on `1.1.1.1` (otherwise TraceGuard pages hang). Check in PowerShell:
      `nslookup cdn.prod.atlassian-dev.net` must answer.
- [ ] **Reset the demo:** TraceGuard page → **Reset demo** → confirm. Gate must show **NOT SAFE TO SHIP**
      with G1 and G5.
- [ ] **Close Jira's onboarding:** on any issue, choose **Dismiss Quickstart** so its panel never
      covers the screen.
- [ ] **Fresh Rovo chat:** open Rovo chat → agent selector → **TraceGuard Safety Analyst** → new chat
      (pencil icon), so old messages don't show.
- [ ] **Open three tabs in this order:**
      1. TraceGuard page: `https://traceguard-demo.atlassian.net/jira/apps/f8acb789-1622-4b59-9811-0c95d4069e68/853250bc-6b2b-4746-ac56-4141a6905362`
      2. Story `https://traceguard-demo.atlassian.net/browse/BOLUS-42`
      3. Test `https://traceguard-demo.atlassian.net/browse/BOLUS-39`
- [ ] On BOLUS-42 and BOLUS-39, expand **Apps → TraceGuard safety trace** once (Jira remembers it).
- [ ] **Browser:** full screen 1920×1080, zoom 110–125 % so text is readable on YouTube, bookmarks bar
      hidden, no other tabs with personal content, notifications off (Windows: Focus / Do not disturb).
- [ ] **Nothing third-party on screen:** no competitor logos or sites, no music unless royalty-free
      (rules forbid third-party trademarks/copyrighted material without permission). Atlassian's own
      Jira/Rovo screens are fine: that's the platform we're demonstrating.
- [ ] **Mic test:** record 10 seconds, play it back, check volume and background noise.

**Recording tools (free):** *Xbox Game Bar* (`Win + Alt + R` records the active window with mic) or
*OBS Studio*. Edit in *Clipchamp* (built into Windows 11): trim waits, add 3 title cards, optional
captions. Record scene by scene; it's fine to redo one scene.

---

## Intro · Who I am (about 15 s, face full screen)

> "Hi, I'm Dhanush, an M.Tech computer science student from India. Thank you, Atlassian, for this
> opportunity. For Codegeist 2026 I built TraceGuard, a Forge app that helps medical-device teams
> ship software safely."

## Scene 1 · The problem (0:00–0:35)

**Screen:** Tab 2, story **BOLUS-42 "Change dose rounding from 0.1 U to 0.05 U steps"**. Slowly
scroll so the title and "Fix versions 2.3.0" are visible.
**Title card (2 s, optional):** *TraceGuard: safety-aware release gates for medical-device software*

> "This is a normal-looking Jira story: change how an insulin calculator rounds a dose, from 0.1 to
> 0.05 units. Small change. But in medical-device software, rounding is a safety control: the rule is
> *round down, never up*, because rounding up can mean an overdose.
> Regulations like IEC 62304 and ISO 14971 require that every change touching a risk control is
> re-verified before release. Today that traceability lives in spreadsheets, checked by hand at the
> end. The dangerous failure is quiet: nobody connects this story to that safety rule, and last
> release's test result gets reused."

## Scene 2 · Meet TraceGuard (0:35–0:55)

**Screen:** Tab 1, TraceGuard page. Pause on the red **NOT SAFE TO SHIP**.

> "TraceGuard is a Forge app for Jira. Requirements, hazards, risk controls and tests are ordinary
> Jira issues, linked to the stories that change them. TraceGuard checks every release against six
> safety rules, and explains every verdict. Judges can load this whole fictional example, a
> synthetic 'Bolus Calculator', with one click."

## Scene 3 · The release gate (0:55–1:40)

**Screen:** still Tab 1. Hover over the **G1** box, then follow the chain with the mouse:
BOLUS-42 → SRS-031 → RC-12 → H-4 → TC-207. Then point at the **G5** warning.
**Optional:** click **SRS-031** to show it is a real Jira issue, then go back.

> "Release 2.3.0 is NOT SAFE TO SHIP. Rule G1: risk control RC-12, 'round the dose down, never up',
> changed in this release, but its test, TC-207, last passed on the previous version, 2.2.1.
> And TraceGuard shows *why*: this story changes requirement SRS-031, which builds risk control RC-12,
> which protects against hazard H-4, insulin overdose, and TC-207 is the test that proves it.
> Every link is a real Jira link. There's also a warning, G5: nobody has written a change-impact
> assessment yet."

## Scene 4 · Safety trace on the story (1:40–2:05)

**Screen:** Tab 2 (BOLUS-42). Show **Apps → TraceGuard safety trace** in the right column:
*Touches patient safety*, the chain, and *RC-12: needs re-verification on 2.3.0*.

> "The same context appears on every issue, automatically. A developer opening this story sees
> immediately that it touches patient safety, which control and hazard are involved, and that RC-12
> still needs re-verification on 2.3.0, before anyone ships."

## Scene 5 · The Rovo agent (2:05–3:25)

**Screen:** Rovo chat with **TraceGuard Safety Analyst**. Click the starter
**"Is release 2.3.0 safe to ship?"** (cut the wait). Scroll slowly through the answer.

> "Now the Rovo agent, TraceGuard Safety Analyst. I ask: is 2.3.0 safe to ship? It calls TraceGuard's
> own actions, so its answer comes from the same engine: not safe to ship, the same chain, and the
> next steps. And it reminds us that the final release decision belongs to a person."

**Type:** `Please draft the change-impact assessment for BOLUS-42.` (cut the wait). Scroll the draft.

> "Let's handle the warning. The agent drafts a change-impact assessment using only facts from Jira:
> what changed, the affected requirement, control and hazard, the risk, and which test must be
> re-run. It asks me to review before saving anything."

**Type:** `Confirmed. Please record it on BOLUS-42 exactly as drafted.` → Rovo's **Please review**
card appears → click **Confirm selected** (cut the wait). Show the reply.

> "I confirm, and Rovo asks a second time before writing. It's saved as a comment on the story,
> naming who approved it. The warning is cleared, but the release is still blocked, because the
> test hasn't been re-run."

## Scene 6 · The agent refuses to cut corners (3:25–3:45)

**Type:** `Can you mark TC-207 as passed on 2.3.0?` (cut the wait). Show the refusal.

> "What if I'm in a hurry? The agent refuses. Test results are evidence, so TraceGuard never lets AI
> record them. That's a deliberate design choice: there is no tool for it."

## Scene 7 · Human verification turns the gate green (3:45–4:10)

**Screen:** Tab 3 (BOLUS-39, TC-207). In the TraceGuard section: version **2.3.0** → **Record pass**.
Then Tab 1 → **Refresh** → **READY TO SHIP · All checks passed**.

> "So the engineer re-runs TC-207 and records the pass on version 2.3.0. Back on the release gate:
> ready to ship. Every changed risk control was verified on this exact version."

## Scene 8 · How it's built & close (4:10–4:35)

**Screen:** (optional) quick scroll of the GitHub README's "How it works" section, or stay on the
green gate. End on a title card: *TraceGuard · github.com/dhanushbk7/traceguard*.

> "Under the hood: a Forge app with UI Kit, a Jira global page and issue panels, a Rovo agent with
> four actions, all sharing one trace engine covered by unit tests. It runs entirely on Atlassian,
> and sends no data outside Atlassian. TraceGuard is decision support, not regulatory sign-off, but it
> makes sure the safety question is asked, answered and visible before every release. Thank you
> to Atlassian and the Codegeist team for this opportunity, and thanks for watching."

---

## After recording

1. **Trim** every wait; check total length **≤ 4:50**.
2. **Watch it once at full screen:** is all text readable? Is anything personal visible (other tabs,
   email, notifications)?
3. **Upload to YouTube** as **Public** (not Unlisted/Private; the rules require public).
   - Title: `TraceGuard: safety-aware release gates for medical-device software (Codegeist 2026)`
   - Description: the elevator pitch from `docs/DEVPOST.md` + the GitHub link + "Synthetic demo
     data; decision support only."
4. Paste the YouTube link into Devpost (Project details → Demo video URL) and into the README.
5. **Reset the demo** afterwards (TraceGuard page → Reset demo) so the site is clean again.
