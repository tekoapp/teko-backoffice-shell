# Decisiones de instalación de teko-backoffice

Generado por `pnpm knx:new` (modo consume). Se cambia con `pnpm knx:config <clave> <valor>`, que reescribe
`platform.config.json`, el bloque administrado de `.env.template` y este documento de forma idempotente.

| Decisión                 | Elegido                                            |
| ------------------------ | -------------------------------------------------- |
| Proveedores de identidad | guardian                                           |
| Fuente de permisos       | token (formato scope, módulo teko)                 |
| BFF core-bff             | proxy -> http://localhost:3100, M2M token-exchange |
| Auditoría                | propia, relay central                              |
| Notificaciones           | sin content                                        |
| Despliegue               | allinone                                           |
| OpenTelemetry            | apagado                                            |
| Prefijo de cookies       | tkb (tkb_sid, tkb_csrf)                            |
| Marca                    | marca por defecto; idiomas es, en (default es)     |

Ejemplos: `pnpm knx:config identity.providers local,guardian`, `pnpm knx:config bffs.crm-bff.m2m.mode client-credentials`,
`pnpm knx:config deploy k8s,allinone`, `pnpm knx:config cookie.prefix acme`.
