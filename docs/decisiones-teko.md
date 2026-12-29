# Decisiones del backoffice de TekoApp

Instanciado con `pnpm knx:new` (modo `consume`) del kit konnectere 1.16.0. Las respuestas del instalador quedan en
`platform.config.json` y [decisiones-instalacion.md](decisiones-instalacion.md).

## Arquitectura

```
navegador -> shell (estático) -+-> /api/auth/v1        auth-bff (3201) -> guardian (OIDC)
                               +-> /api/<dominio>/v1   core-bff (3205) -> core (TekoApp-Backend, /admin/*)
```

- **core**: TekoApp-Backend. Vuelve a autorizar cada llamada; el BFF no es la única barrera.
- **MFE por grupo**: `operations`, `finance`, `catalogs` (menú Operación, Finanzas, Catálogos). Después: revisión,
  usuarios, cumplimiento y sistema.
- **auth-bff**: solo guardian; sesión en Redis, cookie `tkb_*` (`__Host-` en producción, mismo origen); una réplica.
- **core-bff compartido**: `common/` (transversal, extraíble) + `api/<dominio>` + `modules/<dominio>`; cada dominio en su
  prefijo `/api/<dominio>/v1` y sin importar de otro. Partirlo en un BFF por MFE es mover esas dos carpetas y reapuntar
  el prefijo; los MFE no cambian.
- **Identidad**: recurso `urn:tekoapp:admin`, cliente `teko-backoffice` (confidencial, PKCE, `client_secret_post`, MFA).
  Alta de staff y roles en la consola de guardian.

## Registros de paquetes

| Paquetes                                           | Registro                 | Token                                           |
| -------------------------------------------------- | ------------------------ | ----------------------------------------------- |
| `@konnectere/konnectere-*` (alias `@konnectere/*`) | npmjs                    | ninguno                                         |
| `@tekoapp/teko-backoffice-*-web`                   | GitHub Packages, privado | `PACKAGES_TOKEN` (CI) o `gh auth token` (local) |

El `.npmrc` solo mapea `@tekoapp`, y solo en el shell y los MFE. `minimumReleaseAge: 10080` con excepción para los
paquetes propios.

## Puertos

shell 5173 (e2e 5300/5301), auth-bff 3201, core-bff 3205, MFE 5174-5176, guardian 8090, Postgres 55433, Redis 56380,
core e2e 3100.

## Desvíos del kit

- Sin `admin-web`, `crm-web`, `content-web` ni notificaciones (campana, preferencias, push, `sw.js`).
- Sin GitLab CI, k8s, despliegue ni SonarCloud; Docker solo construye y escanea (sin push). Despliegue previsto:
  `allinone`, en la etapa de infraestructura.
- CI con interruptores por variable (ver README). `mfe-bump` y `mfe-refresh` son de activación explícita.
- Release de aplicaciones sin publicación en npm; el commit de release solo con el secreto `GH_TOKEN`.
- `check-forbidden` ya no prohíbe el nombre del producto.
- Licencia propietaria (la misma de TekoApp) en lugar de MIT.
- core-bff: allowlist del proxy vacía; la imagen incluye `proxy-routes.yaml`.
- Correcciones a la salida del instalador: `konnectereConfig` en `playwright.config.ts` y un assert de `scripts/mfe`.

## Pendiente

- Publicar los MFE `0.1.0` y generar el lockfile del shell. Orden: (1) en la organización, permitir solo paquetes
  privados (un paquete público no puede volver a privado); (2) pushear las ramas de cada MFE (sin tag `v*` el release
  no publica); (3) publicar `0.1.0` a mano desde `master` y pushear el tag `v0.1.0`; (4) verificar la visibilidad y dar
  acceso de lectura al shell; (5) instalar en el shell y commitear el lockfile. Detalle en el README de cada MFE.
- Infraestructura: auth-bff exige Postgres 18.
- Infraestructura: en `allinone`, el `env.js` que genera el kit no incluye `GUARDIAN_CONSOLE_URL` y el enlace a guardian
  no aparece. Agregar la clave en el kit o entregar un `env.js` propio. En la imagen nginx del shell sí se emite.

## Login y e2e real (2026-12-29)

- `/auth/login` reemplaza la pantalla del kit y redirige sola a guardian; con `?error=` no redirige, para evitar ciclos.
- Mientras se sale hacia guardian (logout) el login automático no navega: pisaría la salida.
- Poppins self-hosted (OFL, `@fontsource/poppins`, subconjunto latin): sin pedidos a terceros.
- El stack de e2e es local (compose `tkb-e2e`) y el registro en guardian va por su API de administración, sin navegador.
