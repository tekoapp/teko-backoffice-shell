# teko-backoffice-shell

Aplicación host del backoffice de TekoApp (sistema interno del staff). Compone los micro frontends, la sesión, el menú,
la marca y los idiomas (es por defecto, en). No tiene datos propios.

Arquitectura y decisiones: [docs/decisiones-teko.md](docs/decisiones-teko.md) · [ARCHITECTURE.md](ARCHITECTURE.md).

## Piezas

| Repo                             | Rol                                            |
| -------------------------------- | ---------------------------------------------- |
| `teko-backoffice-shell`          | este repo                                      |
| `teko-backoffice-auth-bff`       | login OIDC con guardian y sesión               |
| `teko-backoffice-core-bff`       | BFF compartido hacia el core (TekoApp-Backend) |
| `teko-backoffice-operations-web` | menú Operación                                 |
| `teko-backoffice-finance-web`    | menú Finanzas                                  |
| `teko-backoffice-catalogs-web`   | menú Catálogos                                 |

## Puertos

| Servicio                                  | Puerto             |
| ----------------------------------------- | ------------------ |
| shell (dev)                               | 5173               |
| shell e2e (preview) / remote de prueba    | 5300 / 5301        |
| auth-bff / core-bff                       | 3201 / 3205        |
| MFE (dev) operations / finance / catalogs | 5174 / 5175 / 5176 |
| guardian                                  | 8090               |
| Postgres 18 / Redis (compose de auth-bff) | 55433 / 56380      |

Proxy de Vite: `/api/auth` -> 3201; `/api/operations`, `/api/finance` y `/api/catalogs` -> 3205 (`.env.example`).

## Correr en local

Requiere Node 24 (`.nvmrc`), pnpm 12.29.0 y un token con `read:packages`: los MFE (`@tekoapp/*`) se instalan desde
GitHub Packages privado. Las librerías `@konnectere/konnectere-*` salen de npmjs. El token va por variable de entorno en el
comando, nunca en un archivo.

```bash
env "npm_config_//npm.pkg.github.com/:_authToken=$(gh auth token)" pnpm install
pnpm dev                      # con auth-bff y core-bff levantados
pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build && pnpm check:size
E2E_PORT=5300 pnpm e2e        # Playwright con sesión simulada (MSW)
```

Sin backends: `pnpm dev:mocks` (la sesión se siembra en `sessionStorage`, clave `knx:mock:session`).

## Login

`/auth/login` no tiene botón intermedio: manda directo a guardian (`/api/auth/v1/login/guardian`). Si auth-bff devuelve
`?error=<código>` se muestra el motivo y un botón para reintentar. Tras el logout se vuelve a `/auth/logged-out`.

## e2e real (guardian, BFF y core locales)

Requiere Docker y, clonados al lado, `teko-backoffice-auth-bff` y `teko-backoffice-core-bff` (o `E2E_AUTH_BFF_DIR` /
`E2E_CORE_BFF_DIR`) con sus dependencias instaladas.
El cruzado además usa `TekoApp-Backend` (`../../TekoApp-Backend` o `E2E_BACKEND_DIR`) con sus bases arriba y sembradas
(`pnpm e2e:up` en ese repo). El core se sirve desde acá con `pnpm e2e:core` (puerto 3100), no con su `e2e:serve`, que fija
su propio guardian. `e2e:core` carga el `.env.e2e` del core y le pone encima el issuer y el tenant de este stack, el
`client_id` de `teko-backoffice-core-bff` en `TRUSTED_ADMIN_ACTORS`, el de `teko-backoffice-core-bff-api` en `TRUSTED_CLIENT_IDS` y `teko-shell-e2e` en `PUBLIC_CLIENT_IDS`
(`scripts/guardian/core-env.mjs`). Puertos libres: 8090, 55433, 56380, 3100, 3201, 3205 y 5173.

```bash
pnpm e2e:stack                            # compose tkb-e2e + bootstrap de guardian + .env de los BFF
pnpm e2e:core                             # core en :3100 (en otra terminal)
pnpm e2e:real e2e/guardian.real.spec.ts   # smoke @real: login con TOTP, Panel, logout y permisos
pnpm e2e:real                             # smoke y cruzado con el core (e2e/cross.real.spec.ts)
pnpm e2e:stack:down                       # baja el stack y conserva los volúmenes
```

El cruzado verifica las pantallas de los MFE: necesita versiones publicadas que las incluyan. Las capturas quedan en
`e2e/artifacts/` (ignorado por git).

- El bootstrap (`scripts/guardian-bootstrap.mjs`) es idempotente: crea el recurso `urn:tekoapp:admin`, el catálogo de
  permisos, los roles `teko-superadmin|finance|catalogs|readonly`, el cliente `teko-backoffice` (con MFA), los clientes de
  máquina `teko-backoffice-core-bff` (token exchange) y `teko-backoffice-core-bff-internal` y `teko-backoffice-core-bff-api` (`client_credentials`) y un usuario por rol con TOTP.
- Los secretos quedan en `e2e/.state/` (ignorado por git) y en el `.env` de auth-bff y core-bff. Van juntos con los volúmenes: si
  se borra uno hay que borrar el otro (`pnpm e2e:stack:down` y `docker volume rm tkb-e2e_guardian-postgres-data`).

## Configuración runtime

`public/config/env.js` en desarrollo; en el contenedor lo genera `docker/18-knx-config.envsh` desde variables de entorno.

| Variable                                                                   | Uso                                                                    |
| -------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `COOKIE_PREFIX`                                                            | `tkb`, igual que en los BFF                                            |
| `BRAND_URL`                                                                | marca (`/config/brand.json`)                                           |
| `GUARDIAN_CONSOLE_URL`                                                     | enlace "Staff y roles (guardian)", solo `platform:admin`; solo http(s) |
| `DEFAULT_LOCALE`, `SUPPORTED_LOCALES`, `I18N_OVERRIDES_URL`                | idiomas y textos                                                       |
| `AUTH_UPSTREAM`, `CORE_UPSTREAM`, `OPERATIONS_/FINANCE_/CATALOGS_UPSTREAM` | proxy de nginx                                                         |

## Marca

`brand/brand.json` se importa de los tokens de TekoApp-Frontend-Web con `pnpm knx:brand import` (kit) y se copia a
`public/config/brand.json` (un test exige que sean iguales). Logo y favicon: `public/brand/logo.png`, `public/favicon.ico`.

## MFEs

`pnpm mfe:add|remove|list|sync-channel` (`scripts/mfe/`). Canal por rama: `beta` en develop, `next` en qa, `latest` en
master.

### Ambiente develop

- Shell: https://teko-backoffice.vercel.app (proyecto de Vercel `teko-backoffice`, rama `develop`).
- BFF y guardian en Render: `teko-backoffice-auth-bff`, `teko-backoffice-core-bff` y `teko-backoffice-guardian`.
- Variables del proyecto de Vercel: `PACKAGES_TOKEN`, `AUTH_UPSTREAM`, `CORE_UPSTREAM`, `APP_NAME`, `ENVIRONMENT`,
  `COOKIE_PREFIX`, `GUARDIAN_CONSOLE_URL`, `DEFAULT_LOCALE`, `DEFAULT_BRAND`, `BRAND_URL`, `MF_ENABLED` (`false`) y
  `REMOTES_URL`.

Los MFE de Operación, Finanzas y Catálogos **no se despliegan aparte**: son paquetes npm que el shell instala y
empaqueta al compilar (`src/modules/registry.ts`). Publicar una versión y subirla en `package.json` del shell es todo
el despliegue; no necesitan proyecto de Vercel, remotes ni CORS.

### Si el menú solo muestra la cuenta (Autenticación)

El menú y las tarjetas se filtran por los permisos de la sesión. Una cuenta sin permisos sobre el recurso
`urn:tekoapp:admin` ve únicamente la tarjeta Autenticación. La cuenta de administración de guardian es una de ellas: la
provisión no le asigna ningún rol `teko-*`. Entrar con un usuario de staff (por ejemplo `superadmin@tekoapp.test`) o
asignar el rol en la consola de guardian y volver a iniciar sesión.

## Buscador global (Ctrl/Cmd + K)

Se abre con `Ctrl+K` / `Cmd+K` o con el botón de la barra superior. Busca, por grupos:

- **Recientes**: las últimas 8 pantallas o acciones de cada usuario (`localStorage`, sin datos de personas).
- **Pantallas**: el mismo árbol del menú lateral, con el mismo filtro de permisos. Ignora mayúsculas y acentos.
- **Acciones**: tema, idioma, cerrar sesión y las que aporte cada MFE.
- **Datos**: los buscadores de cada MFE, desde 2 caracteres, con espera de 250 ms y cancelación de la consulta anterior.
  Hoy: usuarios por nombre o correo y profesionales por nombre, correo o documento (`operations`, permisos
  `teko:user.read` y `teko:professionals.read`). Sin pantalla de detalle, se copia el correo.

### Aporte de un MFE (extensión del manifest)

Campo **opcional** `palette` junto al `TekoBackofficeModule`. `@konnectere/contracts` no lo declara ni lo valida: es
compatible hacia atrás. El shell lo valida en `src/palette/contribution.ts`; uno mal formado se ignora con un aviso en
consola, sin afectar al módulo. Las rutas de las acciones deben ser internas.

```ts
palette?: {
  keywords?: Record<string /* id de navegación */, string[]>;
  actions?: { id; label; labelKey?; path; permission?; icon?; keywords? }[];
  searchProviders?: {
    id; label; labelKey?; permission?;
    search(query: string, options: { signal: AbortSignal }): Promise<
      { id; title; subtitle?; path?; copyText? }[]
    >;
  }[];
};
```

`labelKey` es una clave del catálogo i18n del módulo (namespace = su `id`). El permiso del buscador o de la acción solo
decide qué se muestra: el BFF y el core vuelven a validarlo.

## GitHub Actions

Cada job se evalúa antes de tomar un runner. Variables de organización o de repo:

| Variable                                                                 | Apaga (con `false`)                                             | Sin definir              |
| ------------------------------------------------------------------------ | --------------------------------------------------------------- | ------------------------ |
| `ACTIONS_ENABLED`                                                        | todos los jobs                                                  | encendido                |
| `ACTIONS_ON_PRIVATE`                                                     | (con `true` permite correr si el repo es privado)               | en privado no corre nada |
| `SECURITY_SCAN_ENABLED`                                                  | gitleaks, Trivy, jscpd, CodeQL, dependency-review               | encendido                |
| `E2E_ENABLED`                                                            | job de Playwright                                               | encendido                |
| `RELEASE_ENABLED`                                                        | release (tag y GitHub Release)                                  | encendido                |
| `DOCKER_ENABLED`                                                         | build y escaneo de imagen (el release la publica en ghcr)       | encendido                |
| `IMAGE_PUBLISH_ENABLED`                                                  | publicación de la imagen en ghcr desde el release               | encendido                |
| `MFE_NOTIFY_ENABLED`                                                     | **al revés**: solo con `true` corren `mfe-bump` y `mfe-refresh` | apagado                  |
| `MFE_DRIFT_REPORT`                                                       | **al revés**: solo con `true` corre el reporte semanal          | apagado                  |
| `SECURITY_CODEQL`, `SECURITY_DEPENDENCY_REVIEW`, `SECURITY_SARIF_UPLOAD` | con `true` los activa en privado                                | solo en público          |

| Secreto          | Para qué                                                                                                    |
| ---------------- | ----------------------------------------------------------------------------------------------------------- |
| `PACKAGES_TOKEN` | (org) instalar `@tekoapp/*`: `read:packages`. Cargarlo también como secreto de Dependabot                   |
| `GH_TOKEN`       | opcional: commit de release y PRs de `mfe-bump`, `mfe-refresh` y `mfe-promote`. Sin él se saltean con aviso |

`ACTIONS_ON_PRIVATE` es la llave para cuando los repos pasen a privados.

Con el plan Free de GitHub, las variables y los secretos de organización no llegan a repos privados. Al pasar este
repo a privado, para volver a encender el CI hay que cargar en el propio repo `ACTIONS_ON_PRIVATE=true` y `PACKAGES_TOKEN` (también como secreto de Dependabot) y `GH_TOKEN` (o
subir de plan). El apagado por defecto no depende de esa carga.

## Despliegue en Vercel

El shell también corre como sitio estático en Vercel. `scripts/vercel-output.mjs` arma la salida de la Build Output API a
partir de `dist/` y hace lo mismo que el contenedor nginx: `config/env.js` desde variables de entorno, proxies de `/api/*`
a los BFF, cabeceras de seguridad y fallback de la SPA. Configuración del proyecto:

| Campo           | Valor                                                                                              |
| --------------- | -------------------------------------------------------------------------------------------------- |
| Install command | `env "npm_config_//npm.pkg.github.com/:_authToken=$PACKAGES_TOKEN" pnpm install --frozen-lockfile` |
| Build command   | `pnpm build && node scripts/vercel-output.mjs`                                                     |
| Variables       | `PACKAGES_TOKEN`, `AUTH_UPSTREAM`, `CORE_UPSTREAM` y las de `window.__KNX_ENV__` que haga falta    |
