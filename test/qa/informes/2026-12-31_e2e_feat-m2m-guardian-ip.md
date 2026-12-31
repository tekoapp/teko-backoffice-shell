# Informe de pruebas: e2e real con la IP del navegador reenviada al core

| Dato          | Valor                                                                    |
| ------------- | ------------------------------------------------------------------------ |
| Fecha         | 2026-12-31                                                               |
| Rama / commit | feat/m2m-guardian / 7bccda3 + los cambios de este informe                |
| Entorno       | Windows 11, local, Node 22.16.0, pnpm 12.29.0, Docker 29.10.1            |
| Comando       | `pnpm e2e:up` (core), `pnpm e2e:stack`, `pnpm e2e:core`, `pnpm e2e:real` |
| Ejecutor      | ejecución local automatizada                                             |

guardian-standalone 1.13.0 (compose `tkb-e2e`), auth-bff f8590e2, core-bff 6246d46 y TekoApp-Backend
`feat/m2m-guardian-clients` (39ea63f) desde su directorio, con las bases de su `pnpm e2e:up`.

## Resumen

10 pasaron de 10, 0 fallaron, 0 omitidos, 1,8 min. 189 unitarias de 189 (líneas 97,23 %); lint, typecheck, format check y
`verify:forbidden` en verde. No se corrió el e2e con sesión simulada (no cambió código de la app).

## Comprobación nueva

En el caso de `teko-finance`, el navegador manda `X-Forwarded-For: 203.0.113.9` (core-bff con `TRUST_PROXY=true` solo
en el e2e) y `audit_logs.ip_address` de la aprobación en el core es esa IP. Sin el encabezado la columna queda en `::1`
(la de core-bff).

## Defectos

| ID         | Severidad | Descripción                                                                                                                                              | Estado                     |
| ---------- | --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| DEF-BO-006 | media     | el core veía la IP de core-bff                                                                                                                           | corregido y verificado     |
| DEF-BE-OBS | baja      | el alta de una categoría por `/admin` deja `audit_logs` sin IP ni autor (`changed_by` vacío): el contexto de auditoría no llega a esa escritura del core | abierto, del lado del core |

## Logs de servicios

| Servicio                   | ERROR/FATAL | 5xx                      | No manejados | WARN |
| -------------------------- | ----------- | ------------------------ | ------------ | ---- |
| core (`e2e:core`)          | 1           | 2 líneas de un mismo 503 | 0            | 2    |
| shell, auth-bff y core-bff | 0           | 0                        | 0            | 0    |

El error y el 503 son el healthcheck por los umbrales de memoria de esta máquina; los avisos, FCM y GlitchTip sin
configurar.

## Veredicto

APROBADO CON OBSERVACIONES: todo en verde; queda la observación de auditoría del core.

## Evidencia

`test/qa/informes/artefactos/m2m-ip/logs/` (ignorado por git).
