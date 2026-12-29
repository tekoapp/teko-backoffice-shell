import { authorize } from './interaction.mjs';

/** Cliente mínimo de la API de administración de guardian, con un token de la consola y step-up MFA. */
export async function adminApi({ issuer, account, used }) {
  const redirectUri = `${issuer}/v1/bff/callback`;
  const clientId = 'guardian-console';
  const { browser, code, verifier } = await authorize({
    issuer,
    clientId,
    redirectUri,
    params: { scope: 'console', acr_values: 'urn:guardian:acr:2' },
    account,
    used,
  });
  const token = await browser.request('/oauth2/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: clientId,
      redirect_uri: redirectUri,
      code,
      code_verifier: verifier,
    }).toString(),
  });
  // La consola es `cookieSession`: el access token llega en la cookie.
  const accessToken = browser.cookies.get('__Host-gdn_at');
  if (!accessToken) throw new Error(`sin token de administración: HTTP ${token.status}`);

  async function call(method, path, body) {
    const response = await fetch(`${issuer}/v1/admin${path}`, {
      method,
      headers: {
        authorization: `Bearer ${accessToken}`,
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const text = await response.text();
    if (!response.ok) {
      throw new Error(`${method} ${path}: HTTP ${response.status} ${text.slice(0, 400)}`);
    }
    return text ? JSON.parse(text) : undefined;
  }

  async function list(path) {
    const items = [];
    let cursor = null;
    do {
      const query = new URLSearchParams({ limit: '100', ...(cursor ? { cursor } : {}) });
      const page = await call('GET', `${path}?${query}`);
      items.push(...page.items);
      cursor = page.nextCursor;
    } while (cursor);
    return items;
  }

  return { call, list };
}
