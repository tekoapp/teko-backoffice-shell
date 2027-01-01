/** Estado que el bootstrap deja en guardian: recurso, catálogo, roles, cliente y usuarios de e2e. */
export const RESOURCE = { identifier: 'urn:tekoapp:admin', name: 'TekoApp Admin' };
/** Audiencia de la API interna de auth-bff (`/internal/*`). */
export const AUTH_BFF_AUDIENCE = 'urn:teko-backoffice:auth-bff';
/** Audiencia de la API del core para sus clientes de máquina. */
export const CORE_API_AUDIENCE = 'urn:tekoapp:api';

const DASHBOARD = 'dashboard:read';
const crud = (name) => ['create', 'read', 'update', 'delete'].map((action) => `${name}:${action}`);

/** Los permisos de `/admin` del core, con `.` cambiado por `:` en la parte del recurso. */
export const PERMISSIONS = [
  'admin:all',
  DASHBOARD,
  ...crud('user'),
  'user:clients:read',
  'user:mfa:reset',
  ...crud('role'),
  ...crud('permission'),
  'role:permission:assignment:create',
  'user:permission:assignment:create',
  'user:permission:unassignment:delete',
  'role:permission:unassignment:delete',
  'legal:config:manage',
  'legal:consent-audit:read',
  'ai-disclosure:audit:read',
  'service-progress:audit:read',
  'professional-document-types:catalog:manage',
  'professional-documents:review:manage',
  'professional-portfolio:review:manage',
  'professionals:read',
  'professionals:verification:manage',
  'categories:catalog:manage',
  'material-catalog:catalog:manage',
  'contracts:audit:read',
  'ratings:audit:read',
  'payments:audit:read',
  'payments:refund:manage',
  'disputes:adjudication:manage',
  'system:audit:read',
];

export const ROLES = {
  'teko-superadmin': ['admin:all'],
  'teko-finance': [
    DASHBOARD,
    'payments:audit:read',
    'payments:refund:manage',
    'disputes:adjudication:manage',
  ],
  'teko-catalogs': [
    DASHBOARD,
    'categories:catalog:manage',
    'material-catalog:catalog:manage',
    'professional-document-types:catalog:manage',
  ],
  'teko-readonly': [DASHBOARD],
};

/** Nombres de rol anteriores (en español): la provisión los borra si siguen en guardian. */
export const RETIRED_ROLES = ['teko-finanzas', 'teko-catalogos', 'teko-lectura'];

export const USERS = [
  { key: 'superadmin', role: 'teko-superadmin', name: 'Staff Superadmin' },
  { key: 'finance', role: 'teko-finance', name: 'Staff Finanzas' },
  { key: 'catalogs', role: 'teko-catalogs', name: 'Staff Catálogos' },
  { key: 'readonly', role: 'teko-readonly', name: 'Staff Lectura' },
].map((user) => ({ ...user, email: `${user.key}@tekoapp.test` }));

/** Cliente OAuth del backoffice (confidencial, PKCE, `client_secret_post` y MFA obligatorio). */
export function clientSettings(origins) {
  return {
    name: 'teko-backoffice',
    type: 'confidential',
    tokenEndpointAuthMethod: 'client_secret_post',
    grantTypes: ['authorization_code', 'refresh_token'],
    scopes: ['openid', 'profile', 'email'],
    audiences: [RESOURCE.identifier],
    redirectUris: origins.map((origin) => `${origin}/api/auth/v1/callback/guardian`),
    postLogoutRedirectUris: origins.map((origin) => `${origin}/auth/logged-out`),
    mfa: { mode: 'required', allowedFactors: ['totp'] },
    accessTokenTtlSeconds: 600,
  };
}

/**
 * core-bff tiene dos clientes de máquina, uno por destino, para que ningún token lleve la audiencia del otro.
 *
 * Canje (RFC 8693) hacia el core: solo token exchange. Sus audiencias son la del core y el emisor, sin pedir
 * ninguna en el canje: guardian 1.13 no agrega el emisor por sí solo y sin él el token no sirve en `/userinfo`,
 * de donde el core saca el correo y el nombre del staff. Los scopes OIDC son los que conserva el canje.
 */
export function coreBffClientSettings(issuer) {
  return {
    name: 'teko-backoffice-core-bff',
    type: 'confidential',
    tokenEndpointAuthMethod: 'client_secret_basic',
    grantTypes: ['urn:ietf:params:oauth:grant-type:token-exchange'],
    scopes: ['openid', 'profile', 'email'],
    audiences: [RESOURCE.identifier, issuer],
    accessTokenTtlSeconds: 300,
  };
}

/** `client_credentials` hacia la API interna de auth-bff: solo puede refrescar sesiones. */
export function coreBffServiceClientSettings() {
  return {
    name: 'teko-backoffice-core-bff-internal',
    type: 'confidential',
    tokenEndpointAuthMethod: 'client_secret_basic',
    grantTypes: ['client_credentials'],
    scopes: ['auth-bff:session.refresh'],
    audiences: [AUTH_BFF_AUDIENCE],
    accessTokenTtlSeconds: 300,
  };
}

/** `client_credentials` hacia el core: solo para que acepte la IP del navegador que reenvía core-bff. */
export function coreBffApiClientSettings() {
  return {
    name: 'teko-backoffice-core-bff-api',
    type: 'confidential',
    tokenEndpointAuthMethod: 'client_secret_basic',
    grantTypes: ['client_credentials'],
    scopes: ['tekoapp:ip.forward'],
    audiences: [CORE_API_AUDIENCE],
    accessTokenTtlSeconds: 300,
  };
}
