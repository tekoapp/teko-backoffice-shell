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

> **Estado inicial:** los MFE `0.1.0` todavía no están publicados y el repo no trae `pnpm-lock.yaml`. Después de
> publicarlos: instalar (comando de arriba), commitear el lockfile y recién entonces el CI (`--frozen-lockfile`) pasa.

Sin backends: `pnpm dev:mocks` (la sesión se siembra en `sessionStorage`, clave `knx:mock:session`).

## Login

`/auth/login` no tiene botón intermedio: manda directo a guardian (`/api/auth/v1/login/guardian`). Si auth-bff devuelve
`?error=<código>` se muestra el motivo y un botón para reintentar. Tras el logout se vuelve a `/auth/logged-out`.

## e2e real (guardian y auth-bff locales)

Requiere Docker, el repo `teko-backoffice-auth-bff` clonado al lado (o `E2E_AUTH_BFF_DIR`) con sus dependencias
instaladas, y los puertos 8090, 55433, 56380, 3201 y 5173 libres.

```bash
pnpm e2e:stack        # compose tkb-e2e + bootstrap de guardian + .env, build y migraciones de auth-bff
pnpm e2e:real         # smoke @real: login con TOTP, Panel, logout y permisos
pnpm e2e:stack:down   # baja el stack y conserva los volúmenes
```

- El bootstrap (`scripts/guardian-bootstrap.mjs`) es idempotente: crea el recurso `urn:tekoapp:admin`, el catálogo de
  permisos, los roles `teko-superadmin|finanzas|catalogos|lectura`, el cliente `teko-backoffice` (con MFA) y un usuario
  por rol con TOTP.
- Los secretos quedan en `e2e/.state/` (ignorado por git) y en el `.env` de auth-bff. Van juntos con los volúmenes: si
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

## GitHub Actions

Cada job se evalúa antes de tomar un runner. Variables de organización o de repo:

| Variable                                                                 | Apaga (con `false`)                                             | Sin definir              |
| ------------------------------------------------------------------------ | --------------------------------------------------------------- | ------------------------ |
| `ACTIONS_ENABLED`                                                        | todos los jobs                                                  | encendido                |
| `ACTIONS_ON_PRIVATE`                                                     | (con `true` permite correr si el repo es privado)               | en privado no corre nada |
| `SECURITY_SCAN_ENABLED`                                                  | gitleaks, Trivy, jscpd, CodeQL, dependency-review               | encendido                |
| `E2E_ENABLED`                                                            | job de Playwright                                               | encendido                |
| `RELEASE_ENABLED`                                                        | release (tag y GitHub Release)                                  | encendido                |
| `DOCKER_ENABLED`                                                         | build y escaneo de imagen (no se publica)                       | encendido                |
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
