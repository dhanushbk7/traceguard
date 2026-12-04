/**
 * The `jira(method, path, body, options)` function used by the loader and fetch code, built on
 * `requestJira` from @forge/bridge. Calls run as the logged-in user, so Jira checks their
 * permissions on every request.
 *
 * - Returns parsed JSON, or null for empty responses (e.g. 204 No Content).
 * - Throws an Error with Jira's message for any other non-2xx status.
 * - With { allow404: true }, a 404 returns null instead of throwing (used for "does X exist?").
 */
import { requestJira } from '@forge/bridge';

export async function jira(method, path, body, { allow404 = false } = {}) {
  const response = await requestJira(path, {
    method,
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  if (allow404 && response.status === 404) return null;

  const text = await response.text();
  if (!response.ok) {
    throw new Error(`${method} ${path} failed (${response.status}): ${text.slice(0, 500)}`);
  }
  return text ? JSON.parse(text) : null;
}
