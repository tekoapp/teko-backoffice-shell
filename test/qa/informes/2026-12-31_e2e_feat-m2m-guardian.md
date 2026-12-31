# Informe de pruebas: e2e real con identidades M2M de guardian

| Dato          | Valor                                                         |
| ------------- | ------------------------------------------------------------- |
| Fecha         | 2026-12-31                                                    |
| Rama / commit | feat/m2m-guardian / c8b7837                                   |
| Entorno       | Windows 11, local, Node 22.16.0, pnpm 12.29.0, Docker 29.10.1 |
| Comando       | `pnpm e2e:stack && pnpm e2e:real`                             |
| Ejecutor      | ejecución local automatizada                                  |

guardian-standalone 1.13.0 (compose `tkb-e2e`), auth-bff bafc75f, core-bff 920bef5 y TekoApp-Backend `origin/develop`
(`b2a137e`) servido desde una copia aparte con su propio compose (`E2E_BACKEND_DIR`, `E2E_MAILHOG_URL`,
`E2E_PG_CONTAINER`), sin tocar el stack e2e del repo del core.

## Resumen

10 pasaron de 10, 0 fallaron, 0 omitidos, 1,6 min. Además: 186 unitarias del shell (líneas 97,23 %) y 19 e2e con sesión
simulada de 19; lint, typecheck, format check y `verify:forbidden` en verde.

## Resultados

| Caso                                                                       | Estado |
| -------------------------------------------------------------------------- | ------ |
| cross: superadmin, login con TOTP, Panel con datos del core y logout       | OK     |
| cross: menú móvil y colapso en escritorio                                  | OK     |
| cross: teko-readonly sin Finanzas ni Catálogos, 403 por URL y API          | OK     |
| cross: teko-finance aprueba, rechaza y la doble decisión da 409            | OK     |
| cross: teko-catalogs alta, edición, visibilidad y baja en el core          | OK     |
| cross: 403 del core con staff deshabilitado                                | OK     |
| cross: sesión del BFF vencida pasa por guardian                            | OK     |
| cross: token vencido, core-bff lo pide a auth-bff con su identidad (nuevo) | OK     |
| smoke: staff, login, Panel y logout                                        | OK     |
| smoke: teko-readonly                                                       | OK     |

## Comprobaciones directas contra guardian

- Token canjeado: `act.sub` = `client_id` = cliente del canje; `aud` = `urn:tekoapp:admin` y el issuer; conserva
  `sub`, `tid`, `sid`, `acr` 2, `amr`, `auth_time`, `scope` y `permissions`; vive 300 s. `/userinfo` responde 200.
- Token del cliente interno: `aud` = `urn:teko-backoffice:auth-bff`, scope `auth-bff:session.refresh`.
- El cliente interno no obtiene `auth-bff:users.manage` (`invalid_scope`) ni puede canjear (`unauthorized_client`); el
  del canje no puede usar `client_credentials` (`unauthorized_client`).

## Defectos

| ID         | Severidad | Descripción                                                                                                                                       | Estado                                                                                           |
| ---------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| DEF-BO-005 | alta      | canjeando con `audience=urn:tekoapp:admin` el token pierde el issuer en `aud`: `/userinfo` da 401 y el core da de alta staff sin correo ni nombre | corregido: el canje no pide audiencia y el cliente tiene como audiencias la del core y el issuer |

## Desvíos

- Antes de la corrida verde: una falla por `expect` de 10 s en la aprobación (la decisión quedó registrada) y un cierre
  inesperado del proceso de Playwright (código 2147483651), las dos con la máquina cargada por otros procesos.
- El core del e2e sigue con `ADMIN_LEGACY_STAFF_TOKENS=true`: `e2e/support/core.ts` usa el JWT propio del admin para
  preparar datos. Al apagarlo hay que cambiar ese soporte.

## Logs de servicios

| Servicio                                          | ERROR/FATAL | 5xx                      | No manejados | WARN |
| ------------------------------------------------- | ----------- | ------------------------ | ------------ | ---- |
| shell, auth-bff y core-bff (salida de Playwright) | 2           | 0                        | 0            | 0    |
| core (`e2e:serve`)                                | 1           | 3 líneas de un mismo 503 | 0            | 2    |
| guardian, Postgres y Redis                        | 0           | 0                        | 0            | 0    |

- `[CoreClient] timeout del core` (dos líneas, mismo request id) al inicio de la corrida: primer pedido contra el core
  recién levantado con `ts-node`; el caso pasó.
- `Health Check has failed` / `GET /healthcheck 503`: memoria de `ts-node`, admitido por el arnés.

## Evidencia

`test/qa/informes/artefactos/m2m-guardian/logs/` (ignorado por git).

## Veredicto

APROBADO CON OBSERVACIONES: todo en verde; queda pendiente del lado del core exigir `act`/`client_id`.
