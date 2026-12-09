# TraceGuard privacy policy

_Last updated: 9 December 2026_

TraceGuard is a Forge app for Jira Cloud built for the Codegeist 2026 hackathon. This policy explains
what data the app uses and where it goes.

## Summary

- TraceGuard runs entirely on Atlassian's Forge platform. It has **no servers of its own** and
  sends **no data outside Atlassian**.
- It reads and writes data **only inside the Jira site where it is installed**.
- It stores a small amount of personal data: **Atlassian account IDs**, inside Jira issue properties
  (see below).
- We (the developers) have **no access** to your site's data.

## What the app reads

On the Jira site where it is installed, and only with the permissions you grant at installation:

- issues, issue links, fix versions and issue properties of the projects it is used in;
- the account ID of the signed-in user (to set the owner of demo risk controls and to check permissions).

## What the app writes, and where

All writes stay in your Jira site:

| Data | Stored in | Personal data? |
|---|---|---|
| Design-control metadata (role, id, safety class, last test run) | Jira issue property `traceguard` | No |
| Owner of a risk control (`ownerAccountId`) | Jira issue property `traceguard` | **Yes**: an Atlassian account ID |
| Approver of a change-impact assessment (`approvedBy`) | Jira issue property `traceguard` | **Yes**: an Atlassian account ID |
| Change-impact assessment text, mentioning the approver | Jira comment on the work item | **Yes**: an @mention of the approver |
| Demo project, issues, links, versions and link types (only when you click "Load demo data") | Your Jira site | No (synthetic data) |

TraceGuard uses no Forge storage, no cookies, no analytics and no tracking of its own.

## Rovo agent and MCP

When you chat with the TraceGuard Rovo agent, or call TraceGuard tools through the Atlassian MCP
server, the conversation is processed by Atlassian's Rovo and MCP services under Atlassian's own
terms and privacy policy. TraceGuard's actions return only data from your Jira site that you are
allowed to see.

## Retention and deletion

Data written by TraceGuard lives in your Jira site and follows your site's own retention. Removing
an issue, comment or issue property in Jira removes that data. Uninstalling the app stops all
reading and writing. The developers keep no copy of any of it.

## Contact

Questions about this policy: <!-- TODO: support contact chosen by the app owner -->
