import { describe, expect, it } from 'vitest';
import {
  PERMISSIONS,
  RETIRED_ROLES,
  ROLES,
  USERS,
  clientSettings,
  coreBffApiClientSettings,
  coreBffClientSettings,
  coreBffServiceClientSettings,
} from './desired.mjs';

const PERMISSION_KEY = /^[a-z][a-z0-9_-]{0,40}(:[a-z0-9_*-]{1,40}){0,3}$/;

describe('estado deseado en guardian', () => {
  it('el catálogo usa claves válidas, sin puntos ni repetidas', () => {
    expect(PERMISSIONS.every((key) => PERMISSION_KEY.test(key))).toBe(true);
    expect(new Set(PERMISSIONS).size).toBe(PERMISSIONS.length);
    expect(PERMISSIONS).toContain('payments:refund:manage');
  });

  it('cada rol usa solo permisos del catálogo y cada usuario e2e tiene un rol', () => {
    for (const permissions of Object.values(ROLES)) {
      expect(permissions.filter((key) => !PERMISSIONS.includes(key))).toEqual([]);
    }
    expect(ROLES['teko-readonly']).toEqual(['dashboard:read']);
    expect(RETIRED_ROLES.filter((name) => name in ROLES)).toEqual([]);
    expect(USERS.map((user) => user.role).sort()).toEqual(Object.keys(ROLES).sort());
  });

  it('el cliente pide MFA, client_secret_post y vuelve a los dos orígenes', () => {
    const client = clientSettings(['http://localhost:5173', 'http://localhost:5300']);

    expect(client).toMatchObject({
      name: 'teko-backoffice',
      type: 'confidential',
      tokenEndpointAuthMethod: 'client_secret_post',
      audiences: ['urn:tekoapp:admin'],
      mfa: { mode: 'required', allowedFactors: ['totp'] },
      redirectUris: [
        'http://localhost:5173/api/auth/v1/callback/guardian',
        'http://localhost:5300/api/auth/v1/callback/guardian',
      ],
      postLogoutRedirectUris: [
        'http://localhost:5173/auth/logged-out',
        'http://localhost:5300/auth/logged-out',
      ],
    });
  });

  it('core-bff canjea con un cliente que solo llega al core (y a userinfo)', () => {
    const client = coreBffClientSettings('http://localhost:8090');

    expect(client).toMatchObject({
      name: 'teko-backoffice-core-bff',
      type: 'confidential',
      grantTypes: ['urn:ietf:params:oauth:grant-type:token-exchange'],
      audiences: ['urn:tekoapp:admin', 'http://localhost:8090'],
      scopes: ['openid', 'profile', 'email'],
      accessTokenTtlSeconds: 300,
    });
    expect(client).not.toHaveProperty('redirectUris');
  });

  it('y llama a auth-bff con otro que solo puede refrescar sesiones', () => {
    expect(coreBffServiceClientSettings()).toMatchObject({
      name: 'teko-backoffice-core-bff-internal',
      grantTypes: ['client_credentials'],
      audiences: ['urn:teko-backoffice:auth-bff'],
      scopes: ['auth-bff:session.refresh'],
    });
  });

  it('y con un tercero que solo puede reenviar la IP al core', () => {
    expect(coreBffApiClientSettings()).toMatchObject({
      name: 'teko-backoffice-core-bff-api',
      grantTypes: ['client_credentials'],
      audiences: ['urn:tekoapp:api'],
      scopes: ['tekoapp:ip.forward'],
    });
  });
});
