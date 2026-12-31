# Informe de pruebas: guardian 1.13.0 en el e2e del shell

| Dato     | Valor                                                                                                                 |
| -------- | --------------------------------------------------------------------------------------------------------------------- |
| Fecha    | 2026-12-30, 21:00 a 21:35                                                                                             |
| Repo     | teko-backoffice-shell                                                                                                 |
| Rama     | chore/guardian-1.13 (base `5af6539`; único cambio probado: imagen `guardian-standalone` 1.12.1 → 1.13.0)              |
| Código   | auth-bff `5698d4b`, core-bff `f615824`, TekoApp-Backend `62c0aac` (rama `feat/auth-mfa-totp`, árbol de trabajo local) |
| Entorno  | Windows 11, Docker local; shell y BFF con Node 24.24.0, core con Node 22.16.0; pnpm 12.29.0                           |
| Comandos | `pnpm e2e`, `pnpm e2e:stack`, `pnpm e2e:real e2e/guardian.real.spec.ts`, `pnpm e2e:real`, `pnpm e2e:stack:down`       |
| Ejecutor | ejecución local automatizada                                                                                          |

## Resumen

Primera ejecución. El resultado final está en «Cierre de DEF-BO-004».

| Corrida                                                           | Pasaron | Fallaron | No ejecutados |
| ----------------------------------------------------------------- | ------- | -------- | ------------- |
| e2e con sesión simulada (no usa guardian)                         | 19      | 0        | 0             |
| Humo real (`guardian.real.spec.ts`)                               | 2       | 0        | 0             |
| Real completo, código tal como está                               | 2       | 1        | 6             |
| Real completo, con ajuste temporal de diagnóstico (no commiteado) | 9       | 0        | 0             |

## Resultados

| Caso (`@real`)                                        | Tal como está      | Con ajuste de diagnóstico |
| ----------------------------------------------------- | ------------------ | ------------------------- |
| Login staff con TOTP, Panel y logout en guardian      | OK                 | OK                        |
| `teko-readonly` ve Operación y no accede a Finanzas   | OK                 | OK                        |
| Cruzado: superadmin, Panel con datos del core         | FALLA (DEF-BO-004) | OK                        |
| Cruzado: menú móvil                                   | no ejecutado       | OK                        |
| Cruzado: `teko-readonly`, 403 por URL y por API       | no ejecutado       | OK                        |
| Cruzado: finanzas, aprobar, rechazar y 409            | no ejecutado       | OK                        |
| Cruzado: catálogos, alta, edición, visibilidad y baja | no ejecutado       | OK                        |
| Cruzado: 403 del core visible                         | no ejecutado       | OK                        |
| Cruzado: sesión vencida                               | no ejecutado       | OK                        |

## Cambios de guardian 1.13 revisados

- La migración `20270108000000_captcha_observability` se aplicó al arrancar sobre el volumen creado con 1.12.1, y el
  bootstrap (`pnpm e2e:stack`) funcionó sobre esos datos. No se probó sobre volúmenes vacíos.
- El ingreso funciona con el formulario nuevo: el stack no define sitios de captcha, la fila queda oculta y el campo
  señuelo `website` no interfiere.
- La suite no abre la consola de administración ni configura captcha, y no verifica `errorCode` de tickets: no se
  agregaron pruebas. `captcha_event` quedó sin filas.
- El repo no tiene comparaciones de capturas (`toHaveScreenshot`): no hubo líneas base que actualizar.

## Defectos

| ID         | Severidad | Descripción                                                                                                                                                                                                                  | Estado                                 |
| ---------- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| DEF-BO-004 | alta      | `e2e/support/core.ts` registra un usuario y entra enseguida. El core exige ahora correo verificado (TekoApp-Backend `f51bd27`, #90): el usuario queda `PENDING_VERIFICATION` y el login responde 401. No depende de guardian | corregido (ver «Cierre de DEF-BO-004») |

Repro: `pnpm e2e:real` con el core en una versión que incluya `f51bd27`. Diagnóstico: se agregó de forma temporal, después
del onboarding, un `update users set status = 'ACTIVE'` sobre la base e2e local; con eso pasan los 9 casos. El archivo se
restauró y no forma parte del commit. El arreglo verifica el correo con el enlace que llega a MailHog.

## Logs de servicios

| Servicio                                        | `ERROR`/`FATAL`                                 | 5xx | No manejadas | `WARN`              |
| ----------------------------------------------- | ----------------------------------------------- | --- | ------------ | ------------------- |
| compose del backoffice (guardian, bases, redis) | 0                                               | 0   | 0            | 10                  |
| core (ambas corridas completas)                 | 2                                               | 1   | 0            | 7                   |
| auth-bff y core-bff, humo                       | líneas de `CoreClient` «sin respuesta del core» | 0   | 0            | 5 de `PanelService` |
| auth-bff y core-bff, corrida completa           | 0                                               | 0   | 0            | 0                   |

Líneas de error del core: `GET /tekoapp-backend/api/healthcheck - (503 - SERVICE_UNAVAILABLE)` y su resumen `- (503)`.

| Respuesta                               | Origen                    | Explicación                                                 |
| --------------------------------------- | ------------------------- | ----------------------------------------------------------- |
| 503 `healthcheck`                       | core al arrancar          | umbrales de la máquina local; el arranque del e2e lo admite |
| 401 `POST /auth/login`                  | primera corrida completa  | DEF-BO-004                                                  |
| 409 `refund-requests/:id/approve`       | caso de doble decisión    | esperado                                                    |
| 404 `categories/2` (3)                  | caso de baja de categoría | esperado                                                    |
| 401 `GET /api/auth/v1/session`          | shell antes del login     | esperado, todavía no hay sesión                             |
| 403 en `/api/finance` y `/api/catalogs` | casos de permisos         | esperado                                                    |

En el humo no se levanta el core: los errores de `CoreClient` y los avisos del Panel son esperados. Los avisos de guardian
son de configuración de desarrollo (sin Redis, SMS ni correo reales, `http`, clave maestra por variable).

## Desvíos

- El stack e2e de TekoApp-Backend lo comparte otra sesión que corría pruebas: el cruzado se ejecutó en una ventana libre.
  Al terminar, ese stack estaba otra vez en uso y no se bajó.
- El core se sirvió desde la rama local `feat/auth-mfa-totp`, no desde `develop`.

## Evidencia

`test/qa/informes/artefactos/guardian-1.13/` (ignorado por git): logs, JSON de Playwright y captura del login de guardian.

## Cierre de DEF-BO-004 (segunda ejecución, 22:32 a 22:45)

`e2e/support/core.ts` ahora verifica el correo como lo haría el usuario: toma el token del enlace que llega a MailHog y
lo confirma con `POST /auth/email/verify`, sin tocar la base. Código probado: TekoApp-Backend `c5be1d9` (rama local
`feat/auth-mfa-totp`); auth-bff y core-bff sin cambios.

| Corrida                                     | Pasaron | Fallaron | No ejecutados |
| ------------------------------------------- | ------- | -------- | ------------- |
| `pnpm e2e:real` (7 del cruzado y 2 de humo) | 9       | 0        | 0             |
| `pnpm e2e`                                  | 19      | 0        | 0             |

`pnpm lint`, `pnpm typecheck` y Prettier sobre `e2e/` sin avisos.

| Servicio               | `ERROR`/`FATAL` | 5xx | No manejadas | `WARN` |
| ---------------------- | --------------- | --- | ------------ | ------ |
| compose del backoffice | 1               | 0   | 0            | 10     |
| core                   | 2               | 1   | 0            | 6      |
| auth-bff y core-bff    | 0               | 0   | 0            | 0      |

- Core: el mismo 503 de `healthcheck` al arrancar, un 409 (doble decisión) y tres 404 (baja de categoría), esperados. Ya
  no hay 401 en `POST /auth/login`.
- Guardian: una línea `Falló un ciclo del despachador de webhooks; se reintenta en el próximo`, sin causa en el log,
  unos 55 minutos antes de la corrida, con el stack en espera. No se repitió. El stack no configura webhooks. Queda como
  observación.

Evidencia: `test/qa/informes/artefactos/guardian-1.13-bo004/` (ignorado por git).

## Veredicto

APROBADO CON OBSERVACIONES: con DEF-BO-004 corregido, el e2e real pasa completo (9 de 9) con guardian 1.13.0. Las
observaciones son el error aislado del despachador de webhooks y que el core se sirvió desde una rama local.
