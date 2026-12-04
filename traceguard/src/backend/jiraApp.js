/**
 * Backend version of the `jira(method, path, body, options)` function (see frontend/jiraClient.js),
 * for Rovo action functions. Same contract, so fetch.js and the adapter work unchanged.
 *
 * Rovo action functions call Jira AS THE APP (asApp). The app can see more than the user, so
 * every action must first call `assertCanBrowse` / `assertCanEdit` (service.js) for the person
 * chatting with the agent. Never use inputs from the agent for authorization.
 *
 * Paths are built only by our own code from validated keys, so `assumeTrustedRoute` is safe here.
 */
import api, { assumeTrustedRoute } from '@forge/api';

export async function jira(method, path, body, { allow404 = false } = {}) {
  const response = await api.asApp().requestJira(assumeTrustedRoute(path), {
    method,
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  if (allow404 && response.status === 404) return null;

  const text = await response.text();
  if (!response.ok) {
    throw new Error(`${method} ${path} failed (${response.status}): ${text.slice(0, 300)}`);
  }
  return text ? JSON.parse(text) : null;
}
