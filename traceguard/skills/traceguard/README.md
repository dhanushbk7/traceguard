# Using TraceGuard from external AI tools (MCP)

TraceGuard exposes three **read-only** tools through the Atlassian MCP server (Forge `rovo:mcp`):

| Tool | What it does |
|---|---|
| `assess-release` | Verdict for a release (NOT SAFE TO SHIP / SHIP WITH CAUTION / READY TO SHIP) with every finding and its chain |
| `get-trace` | Safety trace of one issue (Jira key like BOLUS-42 or TraceGuard id like RC-12) |
| `find-gaps` | Project-wide traceability gaps |

The write action `record-impact-assessment` is only available inside Rovo, where the user approves
every write. External clients get read-only access by design.

## Connect

1. **Site admin:** external MCP access for Forge apps is off by default. A site admin turns it on in
   Atlassian Administration → your site → **Connected apps** → traceguard → **View app details** →
   **Tools: Expose tools to MCP-compatible apps** → **Enable tools** (per site; can be disabled again).
2. **Endpoint:** `https://mcp.atlassian.com/forge/f8acb789-1622-4b59-9811-0c95d4069e68`
   (HTTP transport; you sign in with your Atlassian account when the client connects).
3. **Example, Claude Code:**
   ```
   claude mcp add --transport http traceguard https://mcp.atlassian.com/forge/f8acb789-1622-4b59-9811-0c95d4069e68
   ```
   Then authenticate from the client's MCP menu.
4. **Optional:** add [`SKILL.md`](SKILL.md) to your agent so it knows when to call each tool and
   follows the same safety rules as the Rovo agent (no invented test results, verdict only after
   `assess-release`).

Tools run with your own Jira permissions: you only see projects you can browse.

> **Status:** the module is deployed and its endpoint answers (sign-in required). The admin
> setting above was verified on a test site; a full client session (OAuth sign-in and tool calls)
> has not been demonstrated yet. Treat this as a Preview feature.
