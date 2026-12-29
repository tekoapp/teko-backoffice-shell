import { createHash, randomBytes } from 'node:crypto';
import { nextTotp } from './totp.mjs';

/** Recorre por API las pantallas de login de guardian (sin navegador), incluido el TOTP. */

class Browser {
  cookies = new Map();

  constructor(issuer) {
    this.issuer = issuer;
  }

  async request(url, { method = 'GET', headers = {}, body } = {}) {
    const response = await fetch(new URL(url, this.issuer), {
      method,
      redirect: 'manual',
      headers: {
        ...headers,
        ...(this.cookies.size > 0
          ? { cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ') }
          : {}),
      },
      ...(body === undefined ? {} : { body }),
    });
    for (const raw of response.headers.getSetCookie()) {
      const [name, ...value] = raw.split(';')[0].split('=');
      this.cookies.set(name, value.join('='));
    }
    return response;
  }
}

async function json(response, what) {
  const text = await response.text();
  if (!response.ok) throw new Error(`${what}: HTTP ${response.status} ${text.slice(0, 400)}`);
  return text ? JSON.parse(text) : {};
}

function interactionClient(browser, id, csrf) {
  const headers = {
    origin: browser.issuer,
    'x-csrf-token': csrf,
    'content-type': 'application/json',
  };
  return async (step, body = {}) =>
    json(
      await browser.request(`/v1/interactions/${id}/${step}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      }),
      `interacción ${step}`,
    );
}

/** Segundo factor: enrola TOTP la primera vez; después verifica con el secreto guardado. */
async function secondFactor({ browser, id, post, account, used }) {
  const view = await json(await browser.request(`/v1/interactions/${id}`), 'interacción');
  if (view.step === 'enroll') {
    const enrollment = await post('mfa/enroll/totp');
    account.totpSecret = enrollment.secret;
    return post('mfa/enroll/totp/confirm', {
      factorId: enrollment.factorId,
      code: await nextTotp(account.totpSecret, used),
    });
  }
  if (!account.totpSecret) {
    throw new Error(
      `${account.email} ya tiene TOTP y no hay secreto guardado: borrá los volúmenes de tkb-e2e y e2e/.state`,
    );
  }
  return post('mfa/verify', { method: 'totp', code: await nextTotp(account.totpSecret, used) });
}

async function completeLogin(context, first) {
  const { browser, post } = context;
  let next = first;
  for (let turns = 0; turns < 6; turns += 1) {
    if (next.next === 'mfa') next = await secondFactor(context);
    else if (next.next === 'consent') next = await post('consent', { approve: true });
    else if (next.next === 'resume' || next.next === 'redirect') {
      const resumed = await browser.request(next.resumeUrl ?? next.redirectUrl);
      return new URL(resumed.headers.get('location'), browser.issuer);
    } else throw new Error(`paso de login no contemplado: ${next.next}`);
  }
  throw new Error('el login en guardian no terminó');
}

/**
 * Authorization Code + PKCE completo para `account` (se le agrega `totpSecret` si enrola). Devuelve el código y el
 * verificador.
 */
export async function authorize({ issuer, clientId, redirectUri, params, account, used }) {
  const browser = new Browser(issuer);
  const verifier = randomBytes(32).toString('base64url');
  const query = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: redirectUri,
    state: randomBytes(8).toString('hex'),
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256',
    ...params,
  });
  const start = await browser.request(`/oauth2/authorize?${query}`);
  const location = new URL(start.headers.get('location') ?? '', issuer);
  const id = location.searchParams.get('interaction_id');
  if (!id) throw new Error(`authorize no abrió el login: HTTP ${start.status} ${location.search}`);
  const view = await json(await browser.request(`/v1/interactions/${id}`), 'interacción');
  const post = interactionClient(browser, id, view.csrfToken);
  const first = await post('login', { email: account.email, password: account.password });
  const done = await completeLogin({ browser, id, post, account, used }, first);
  const code = done.searchParams.get('code');
  if (!code) throw new Error(`login sin código: ${done.searchParams.get('error')}`);
  return { browser, code, verifier };
}
