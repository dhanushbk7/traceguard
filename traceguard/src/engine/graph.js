/**
 * Trace graph: an in-memory model of design-control items and the links between them.
 *
 * The engine does NOT talk to Jira. A separate adapter turns Jira issues into the plain objects
 * below, which keeps this file easy to unit-test with `node --test`.
 *
 * Item (one Jira issue):
 *   { key: 'SRS-031', role: 'requirement', summary: '...', fixVersions: ['2.3.0'],
 *     props: { safetyClass: 'C', ownerAccountId: '...', lastRun: { version, result, date } } }
 *
 * Roles: 'user-need' | 'requirement' | 'hazard' | 'risk-control' | 'test' | 'work-item'
 *
 * Edge (one directed link), always written "from → to":
 *   derives     requirement  → user-need     (the requirement comes from this user need)
 *   risk        requirement  → hazard        (if this requirement fails, this hazard can happen)
 *   mitigates   risk-control → hazard        (the control reduces this hazard)
 *   realizes    requirement  → risk-control  (the requirement is how the control is built)
 *   implements  work-item    → requirement   (the story/bug changes this requirement's code)
 *   verifies    test         → requirement | risk-control
 *
 * Complexity: building the graph is O(items + edges); every lookup afterwards is O(1) per edge.
 */

export const ROLES = ['user-need', 'requirement', 'hazard', 'risk-control', 'test', 'work-item'];
export const EDGE_KINDS = ['derives', 'risk', 'mitigates', 'realizes', 'implements', 'verifies'];

export class TraceGraph {
  /**
   * @param {Array<object>} items  plain item objects (see top of file)
   * @param {Array<{from: string, to: string, kind: string}>} edges
   */
  constructor(items, edges) {
    // key -> item, for O(1) lookup by issue key.
    this.items = new Map();
    // Two adjacency maps, so we can walk links in both directions:
    //   out.get(key).get(kind) = keys this item points TO with that kind
    //   in.get(key).get(kind)  = keys that point AT this item with that kind
    this.out = new Map();
    this.in = new Map();

    for (const item of items) {
      if (!ROLES.includes(item.role)) {
        throw new Error(`Unknown role "${item.role}" on ${item.key}`);
      }
      // Fill in defaults so the rest of the engine never has to check for undefined.
      this.items.set(item.key, { fixVersions: [], props: {}, ...item });
    }

    for (const edge of edges) {
      if (!EDGE_KINDS.includes(edge.kind)) {
        throw new Error(`Unknown edge kind "${edge.kind}" (${edge.from} → ${edge.to})`);
      }
      // Ignore links to issues we didn't load (e.g. an issue in another project).
      if (!this.items.has(edge.from) || !this.items.has(edge.to)) continue;
      addTo(this.out, edge.from, edge.kind, edge.to);
      addTo(this.in, edge.to, edge.kind, edge.from);
    }
  }

  get(key) {
    return this.items.get(key);
  }

  /** Keys that `key` points to with `kind`, e.g. targets('BOLUS-142', 'implements') → ['SRS-031']. */
  targets(key, kind) {
    return [...(this.out.get(key)?.get(kind) ?? [])];
  }

  /** Keys that point at `key` with `kind`, e.g. sources('RC-12', 'verifies') → ['TC-207']. */
  sources(key, kind) {
    return [...(this.in.get(key)?.get(kind) ?? [])];
  }

  /** All items with a given role. */
  byRole(role) {
    return [...this.items.values()].filter((item) => item.role === role);
  }

  /**
   * Everything one step upstream and downstream of an item, grouped by relation.
   * Used by the issue panel and by the Rovo `get-trace` action.
   */
  neighbourhood(key) {
    const result = { item: this.get(key), outgoing: {}, incoming: {} };
    for (const kind of EDGE_KINDS) {
      const outKeys = this.targets(key, kind);
      const inKeys = this.sources(key, kind);
      if (outKeys.length) result.outgoing[kind] = outKeys.map((k) => this.get(k));
      if (inKeys.length) result.incoming[kind] = inKeys.map((k) => this.get(k));
    }
    return result;
  }
}

// Helper: map.get(key).get(kind) is a Set of keys; create the inner containers on first use.
function addTo(map, key, kind, value) {
  if (!map.has(key)) map.set(key, new Map());
  const byKind = map.get(key);
  if (!byKind.has(kind)) byKind.set(kind, new Set());
  byKind.get(kind).add(value);
}
