/** Variables del core e2e que lo atan al guardian de este stack. Pisan las de su `.env.e2e`. */
export const CORE_PORT = 3100;
/** `X-Client-Id` con el que el e2e prepara datos en las rutas previas a la sesión. */
export const E2E_PUBLIC_CLIENT_ID = 'teko-shell-e2e';

export function coreEnv({ issuer, tenantId, coreBff, coreBffApi }) {
  if (!issuer || !tenantId || !coreBff?.clientId || !coreBffApi?.clientId) {
    throw new Error('falta el estado de guardian: correr pnpm e2e:stack');
  }
  return {
    PORT: String(CORE_PORT),
    BASE_URL: `http://localhost:${CORE_PORT}`,
    GUARDIAN_ISSUER: issuer,
    GUARDIAN_JWKS_URI: `${issuer}/.well-known/jwks.json`,
    GUARDIAN_AUDIENCE: 'urn:tekoapp:admin',
    GUARDIAN_TENANT_ID: tenantId,
    // `act.sub` de los tokens canjeados: el `client_id` de `teko-backoffice-core-bff`.
    TRUSTED_ADMIN_ACTORS: coreBff.clientId,
    // Cliente con el que core-bff presenta la IP del navegador (`tekoapp:ip.forward`).
    GUARDIAN_API_AUDIENCE: 'urn:tekoapp:api',
    TRUSTED_CLIENT_IDS: coreBffApi.clientId,
    PUBLIC_CLIENT_IDS: E2E_PUBLIC_CLIENT_ID,
    // La preparación de datos entra a `/admin` con el JWT propio del admin sembrado.
    ADMIN_LEGACY_STAFF_TOKENS: 'true',
    EMAIL_RULES_MODE: 'off',
  };
}
