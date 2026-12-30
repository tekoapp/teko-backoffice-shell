# Informe de pruebas: e2e cruzado del backoffice

| Dato     | Valor                                                                                                               |
| -------- | ------------------------------------------------------------------------------------------------------------------- |
| Fecha    | 2026-12-29                                                                                                          |
| Rama     | test/e2e-cruzado (base `bb1586f`)                                                                                   |
| Código   | core `c065bb2`, auth-bff `40a265c`, core-bff `79e5487`, operations `32734cb`, finance `62a95ee`, catalogs `0380821` |
| Entorno  | Windows 11, Docker 29.6.2; guardian 1.12.1 y core e2e en :3100; shell y BFF con Node 24, core con Node 22           |
| Comando  | `pnpm e2e:real e2e/cross.real.spec.ts e2e/guardian.real.spec.ts`                                                    |
| MFE      | empaquetados con `pnpm pack` desde sus ramas e instalados con `overrides` local, sin commitear                      |
| Ejecutor | agente implementador                                                                                                |

## Resumen

9 pasaron de 9 (7 del cruzado y 2 del smoke), 0 fallaron, 0 omitidos, 2,2 min. Con el código final del shell:
177 unitarias de 177 (líneas 97,22 %), 19 e2e con sesión simulada de 19, lint, tipos y formato sin avisos.

## Resultados del cruzado

| Caso                                                        | Verificación                                                                             | Estado |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ------ |
| Login staff (contraseña y TOTP), Panel y logout             | cifras del Panel iguales a las del core                                                  | OK     |
| Menú móvil (390 px) y colapso en escritorio                 | abre, navega, cierra y la barra se angosta                                               | OK     |
| `teko-lectura`                                              | sin Finanzas ni Catálogos; aviso por URL y 403 por API                                   | OK     |
| `teko-finanzas`: listar, aprobar y rechazar                 | core: `APPROVED` / `REJECTED`, `decidedBy` = `StaffMembers.referenceId`, pago `REFUNDED` | OK     |
| Motivo corto y doble decisión                               | no decide; 409 con el mensaje del core visible                                           | OK     |
| `teko-catalogos`: alta, edición, visibilidad, estado y baja | cada paso leído en el core; tras la baja, 404                                            | OK     |
| 403 del core con sesión válida (staff deshabilitado)        | aviso de acceso denegado en pantalla                                                     | OK     |
| Sesión del BFF vencida                                      | pasa por guardian; con SSO vivo reingresa sin contraseña, sin SSO la pide                | OK     |

Capturas del Panel, la lista y el detalle de reembolsos a 390 y 1440 px, claro y oscuro: sin desplazamiento horizontal
del documento. En 390 px la tabla se desplaza dentro de su contenedor.

## Defectos

| ID         | Severidad | Descripción                                                                           | Estado                                       |
| ---------- | --------- | ------------------------------------------------------------------------------------- | -------------------------------------------- |
| DEF-BO-001 | media     | a 390 px la barra superior medía 493 px y desplazaba toda la página                   | corregido en el shell                        |
| DEF-BO-002 | alta      | los MFE `0.1.0` publicados no traen las pantallas: el shell commiteado no las muestra | corregido: MFE `0.2.0-beta.1` en el lockfile |
| DEF-BO-003 | baja      | el logo tiene mucho margen transparente y el isotipo casi no se ve en la barra        | corregido: logo recortado a 276 px           |

## Logs de servicios

| Servicio               | `ERROR`   | 5xx | No manejadas | Observación                                                                         |
| ---------------------- | --------- | --- | ------------ | ----------------------------------------------------------------------------------- |
| core                   | 15 líneas | 1   | 0            | un 409 (doble decisión) y tres 404 (tras la baja), esperados; un 503 de healthcheck |
| auth-bff y core-bff    | 0         | 0   | 0            | las líneas con `Error` del log de Playwright son sondeos previos al arranque        |
| compose del backoffice | 0         | 0   | 0            | 10 avisos                                                                           |

El 503 es `GET /tekoapp-backend/api/healthcheck` al arrancar: los umbrales de heap y disco no se cumplen en esta máquina.
No forma parte de ningún caso y no se identificó quién lo pidió. El core avisa además que FCM queda deshabilitado
(clave de prueba inválida).

## Evidencia

`e2e/artifacts/*.png` y `test/qa/informes/artefactos/e2e-cruzado/logs/` (ambos ignorados por git).

## Veredicto

APROBADO: los flujos pasan contra los servicios reales. DEF-BO-002 quedó corregido al publicar los MFE `0.2.0-beta.1`
y fijarlos en el lockfile; DEF-BO-003, al recortar el margen del logo.

## Corrección posterior del CI del PR

Con los MFE `0.2.0-beta.1` instalados desde el registro, "Catálogos" es un desplegable con la subsección "Categorías":
la prueba de humo con sesión simulada ahora lo abre antes de entrar. El secreto del test de TOTP (vector público de RFC 6238) se genera al correr. Última corrida: 177 unitarias de 177, 19 e2e de 19, lint, tipos, formato, build y
presupuesto de bundle sin fallos.
