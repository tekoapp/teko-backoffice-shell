// Valores por defecto para desarrollo. En el contenedor este archivo se regenera al arrancar
// desde variables de entorno (docker/18-knx-config.envsh). Ver src/config/env.ts.
window.__KNX_ENV__ = {
  APP_NAME: 'TekoApp Backoffice',
  BRAND_URL: '/config/brand.json',
  // Consola de guardian (enlace "Staff y roles (guardian)", solo platform:admin).
  GUARDIAN_CONSOLE_URL: 'http://localhost:8090',
  DEFAULT_BRAND: 'default',
  // DEFAULT_LOCALE: 'es',
  // SUPPORTED_LOCALES: 'es,en',
  // I18N_OVERRIDES_URL: '/config/i18n-overrides.json',
  MF_ENABLED: 'false',
  REMOTES_URL: '/config/remotes.json',
  ENVIRONMENT: 'development',
  // Prefijo de cookies (mismo valor que COOKIE_PREFIX de los BFFs): `<prefijo>_sid` y `__Host-<prefijo>_csrf`.
  COOKIE_PREFIX: 'tkb',
};
