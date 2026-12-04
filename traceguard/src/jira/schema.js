/**
 * How TraceGuard stores design-control data inside Jira.
 *
 * 1. Each design-control issue has an ISSUE PROPERTY with key `traceguard`:
 *      { role: 'requirement', ref: 'SRS-031', safetyClass: 'C', ownerAccountId, lastRun, ... }
 *    Issues without this property are treated as ordinary work items (stories, bugs, tasks).
 *    Issue properties are invisible in the issue view but can be read by apps and searched in JQL,
 *    so no Jira admin has to add custom fields or issue types.
 *
 * 2. Each trace relation is a real JIRA ISSUE LINK with one of the link types below, so people
 *    see the links in the normal issue view, and Rovo / Teamwork Graph see them too.
 *
 * Direction convention: an edge "from → to" (see engine/graph.js) is stored so that, when reading
 * the `from` issue, Jira reports the link under `outwardIssue` = `to`, with the outward text
 * (e.g. SRS-031 "realizes" RC-12, and RC-12 "is realized by" SRS-031).
 */

export const PROPERTY_KEY = 'traceguard';

// One Jira link type per edge kind. `name` must be unique on the site, hence the "TG" prefix.
export const LINK_TYPES = [
  { kind: 'derives', name: 'TG Derives', outward: 'derives from', inward: 'is source of' },
  { kind: 'risk', name: 'TG Risk', outward: 'can cause hazard', inward: 'can be caused by' },
  { kind: 'mitigates', name: 'TG Mitigates', outward: 'mitigates', inward: 'is mitigated by' },
  { kind: 'realizes', name: 'TG Realizes', outward: 'realizes', inward: 'is realized by' },
  { kind: 'implements', name: 'TG Implements', outward: 'implements', inward: 'is implemented by' },
  { kind: 'verifies', name: 'TG Verifies', outward: 'verifies', inward: 'is verified by' },
];

// Lookup table: Jira link type name → edge kind ('TG Realizes' → 'realizes').
export const KIND_BY_LINK_NAME = Object.fromEntries(LINK_TYPES.map((t) => [t.name, t.kind]));
