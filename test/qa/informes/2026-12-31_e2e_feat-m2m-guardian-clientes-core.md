# Informe de pruebas: e2e real contra los clientes de máquina del core

| Dato          | Valor                                                                                  |
| ------------- | -------------------------------------------------------------------------------------- |
| Fecha         | 2026-12-31                                                                             |
| Rama / commit | feat/m2m-guardian / 7f2dea8 + los cambios de este informe                              |
| Entorno       | Windows 11, local, Node v22.16.0, pnpm 12.29.0, Docker                                 |
| Comando       | `pnpm e2e:stack`, `pnpm e2e:core`, `E2E_PG_CONTAINER=shell-m2m-postgres pnpm e2e:real` |
| Ejecutor      | agente implementador                                                                   |

guardian-standalone 1.13.0 (compose `tkb-e2e`), auth-bff f8590e2, core-bff be2ba93 y TekoApp-Backend
`feat/m2m-guardian-clients` (39ea63f) desde un clon temporal, con bases propias (`shell-m2m-*`, en memoria), sin tocar
el repo del core.

## Resumen

10 pasaron de 10 en el e2e real, 0 fallaron, 0 omitidos, 2,3 min. 188 unitarias de 188 (líneas 97,23 %), 19 e2e con
sesión simulada de 19; lint, typecheck, format check y `verify:forbidden` en verde.

## Cubierto

| Caso                                                                                       | Estado                                                                                 |
| ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| Preparación de datos en rutas previas a la sesión con `X-Client-Id` (`teko-shell-e2e`)     | OK                                                                                     |
| Preparación en `/admin` con el JWT propio del admin sembrado (`ADMIN_LEGACY_STAFF_TOKENS`) | OK                                                                                     |
| Cruzado (8 casos) y smoke (2) con el token de staff canjeado por core-bff                  | OK                                                                                     |
| Control negativo: otro `TRUSTED_ADMIN_ACTORS`, mismo caso del Panel                        | OK (falla como se espera: `Token de staff rechazado: ERR_JWT_CLAIM_VALIDATION_FAILED`) |

## Hallazgos

| ID         | Severidad | Descripción                                                                                                                                                                                        | Estado                        |
| ---------- | --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| DEF-BO-006 | media     | core-bff reenvía la IP con `X-Teko-Bff-Key` + `X-Teko-Client-Ip`; el core ya solo la acepta con un token `client_credentials` con `tekoapp:ip.forward`: ve la IP de core-bff (auditoría y límites) | pendiente en core-bff         |
| DEF-BO-007 | baja      | `e2e:serve` del core pisa `GUARDIAN_*` y `TRUSTED_ADMIN_ACTORS` con los de su propio arnés; no sirve para un guardian externo                                                                      | esquivado con `pnpm e2e:core` |

DEF-BO-006 sale de leer el código de ambos repos (`core-client.ts`, `client-ip.helper.ts`), no de un caso de prueba.

## Logs de servicios

| Servicio                   | ERROR | 5xx                    | No manejados | WARN |
| -------------------------- | ----- | ---------------------- | ------------ | ---- |
| core (`e2e:core`)          | 2     | 1 (503 de healthcheck) | 0            | 7    |
| shell, auth-bff y core-bff | 0     | 0                      | 0            | 0    |

El 503 es por los umbrales de heap y disco de esta máquina. Entre los avisos: FCM deshabilitado y
`TRUSTED_CLIENT_IDS` vacía, los dos esperados.

## Desvíos

- No se probó `pnpm e2e:core` sobre el directorio original del core ni con las bases de su `pnpm e2e:up`.
- No se probó un token de staff pedido sin canje ni uno de otro tenant (lo cubren las pruebas del core).

## Evidencia

`test/qa/informes/artefactos/m2m-clients/logs/` (ignorado por git).

## Veredicto

APROBADO CON OBSERVACIONES: todo en verde; falta que core-bff adopte el reenvío de IP nuevo.
