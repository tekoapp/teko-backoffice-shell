/** Estado que el bootstrap deja en guardian: recurso, catálogo, roles, cliente y usuarios de e2e. */
export const RESOURCE = { identifier: 'urn:tekoapp:admin', name: 'TekoApp Admin' };

const DASHBOARD = 'dashboard:read';
const crud = (name) => ['create', 'read', 'update', 'delete'].map((action) => `${name}:${action}`);

/** Los permisos de `/admin` del core, con `.` cambiado por `:` en la parte del recurso. */
export const PERMISSIONS = [
  'admin:all',
  DASHBOARD,
  ...crud('user'),
  'user:clients:read',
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
