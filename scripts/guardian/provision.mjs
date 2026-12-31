import {
  PERMISSIONS,
  RESOURCE,
  RETIRED_ROLES,
  ROLES,
  USERS,
  clientSettings,
  coreBffApiClientSettings,
  coreBffClientSettings,
  coreBffServiceClientSettings,
} from './desired.mjs';
import { authorize } from './interaction.mjs';
import { newPassword } from './state.mjs';

/** Pasos idempotentes: crean lo que falta y vuelven a fijar lo que ya existe. */

async function ensureResource(api, base) {
  const found = (await api.list(`${base}/resources`)).find(
    (resource) => resource.identifier === RESOURCE.identifier,
  );
  if (!found) {
    return api.call('POST', `${base}/resources`, {
      ...RESOURCE,
      permissions: PERMISSIONS.map((key) => ({ key })),
    });
  }
  // El listado no trae el catálogo: se lee del detalle.
  const detail = await api.call('GET', `${base}/resources/${found.id}`);
  const present = new Set(detail.permissions.map((permission) => permission.key));
  const missing = PERMISSIONS.filter((key) => !present.has(key));
  if (missing.length > 0) {
    await api.call('POST', `${base}/resources/${found.id}/permissions`, {
      permissions: missing.map((key) => ({ key })),
    });
  }
  return found;
}

async function ensureRoles(api, base, resourceId) {
  const existing = await api.list(`${base}/roles`);
  const ids = {};
  for (const [name, permissions] of Object.entries(ROLES)) {
    const role =
      existing.find((candidate) => candidate.name === name) ??
      (await api.call('POST', `${base}/roles`, { name }));
    await api.call('PUT', `${base}/resources/${resourceId}/roles/${role.id}/permissions`, {
      permissions,
    });
    ids[name] = role.id;
  }
  for (const retired of existing.filter((role) => RETIRED_ROLES.includes(role.name))) {
    await api.call('DELETE', `${base}/roles/${retired.id}`);
  }
  return ids;
}

/** El secreto solo viaja al crear o rotar: si no quedó guardado, se rota. */
async function ensureClient(api, base, settings, saved) {
  const found = (await api.list(`${base}/clients`)).find(
    (client) => client.name === settings.name && client.status === 'active',
  );
  if (!found) {
    const created = await api.call('POST', `${base}/clients`, settings);
    return { clientId: created.clientId, clientSecret: created.secret };
  }
  const { name: _name, type: _type, tokenEndpointAuthMethod: _method, ...changes } = settings;
  // Las rutas de administración usan el `id` público del registro, no el `client_id` de OAuth.
  await api.call('PATCH', `${base}/clients/${found.id}`, changes);
  if (saved.clientId === found.clientId && saved.clientSecret) {
    return { clientId: found.clientId, clientSecret: saved.clientSecret };
  }
  const rotated = await api.call('POST', `${base}/clients/${found.id}/secret`, {});
  return { clientId: found.clientId, clientSecret: rotated.secret };
}

async function ensureUsers(api, base, roleIds, saved) {
  const existing = await api.list(`${base}/users`);
  const accounts = {};
  for (const user of USERS) {
    const previous = saved[user.key] ?? {};
    let found = existing.find((candidate) => candidate.email === user.email);
    const account = {
      email: user.email,
      name: user.name,
      password: previous.password ?? newPassword(),
      // El secreto TOTP solo vale para el mismo usuario.
      ...(found && previous.totpSecret ? { totpSecret: previous.totpSecret } : {}),
    };
    if (found && !previous.password) {
      throw new Error(`${user.email} ya existe y no hay contraseña guardada: borrá los volúmenes`);
    }
    found ??= await api.call('POST', `${base}/users`, {
      email: user.email,
      displayName: user.name,
      password: account.password,
    });
    await api.call('PUT', `${base}/users/${found.id}/roles/${roleIds[user.role]}`, {});
    accounts[user.key] = account;
  }
  return accounts;
}

/** Entra una vez con cada usuario nuevo para que quede su TOTP enrolado. */
export async function enrollUsers({ issuer, clientId, redirectUri, accounts, used }) {
  for (const account of Object.values(accounts)) {
    if (account.totpSecret) continue;
    await authorize({
      issuer,
      clientId,
      redirectUri,
      params: { scope: 'openid profile email', resource: RESOURCE.identifier },
      account,
      used,
    });
  }
}

export async function provision(api, { issuer, origins, state }) {
  const tenant = (await api.list('/tenants')).find((candidate) => candidate.slug === 'platform');
  if (!tenant) throw new Error('falta el tenant platform (¿corrió el seed de guardian?)');
  const base = `/tenants/${tenant.id}`;
  const resource = await ensureResource(api, base);
  const roleIds = await ensureRoles(api, base, resource.id);
  const client = await ensureClient(api, base, clientSettings(origins), state);
  const coreBff = await ensureClient(api, base, coreBffClientSettings(issuer), state.coreBff ?? {});
  const coreBffService = await ensureClient(
    api,
    base,
    coreBffServiceClientSettings(),
    state.coreBffService ?? {},
  );
  const coreBffApi = await ensureClient(
    api,
    base,
    coreBffApiClientSettings(),
    state.coreBffApi ?? {},
  );
  const users = await ensureUsers(api, base, roleIds, state.users ?? {});
  return { tenantId: tenant.id, ...client, coreBff, coreBffService, coreBffApi, users };
}
