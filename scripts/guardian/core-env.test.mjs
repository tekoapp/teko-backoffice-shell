import { describe, expect, it } from 'vitest';
import { E2E_PUBLIC_CLIENT_ID, coreEnv } from './core-env.mjs';

const state = {
  issuer: 'http://localhost:8090',
  tenantId: 't1',
  coreBff: { clientId: 'bff-1' },
  coreBffApi: { clientId: 'bff-ip' },
};

describe('coreEnv', () => {
  it('ata el core al tenant y al actor del canje', () => {
    expect(coreEnv(state)).toMatchObject({
      GUARDIAN_JWKS_URI: 'http://localhost:8090/.well-known/jwks.json',
      GUARDIAN_TENANT_ID: 't1',
      TRUSTED_ADMIN_ACTORS: 'bff-1',
      TRUSTED_CLIENT_IDS: 'bff-ip',
      PUBLIC_CLIENT_IDS: E2E_PUBLIC_CLIENT_ID,
    });
  });

  it('falla sin el bootstrap', () => {
    expect(() => coreEnv({})).toThrow('e2e:stack');
  });
});
