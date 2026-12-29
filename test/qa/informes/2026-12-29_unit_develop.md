# Informe de pruebas: teko-backoffice-shell

| Dato          | Valor                                                            |
| ------------- | ---------------------------------------------------------------- |
| Fecha         | 2026-12-29                                                       |
| Rama / commit | develop / e4b4058                                                |
| Entorno       | Windows 11, local, Node 24.24.0, pnpm 12.29.0, sin Docker        |
| Comando       | `vitest run --reporter=json` y `playwright test --reporter=json` |
| Ejecutor      | agente implementador                                             |

## Unitarias

Totales: 151 pasaron, 0 fallaron, 0 omitidos, de 151.
Typecheck, format check y build en verde. Lint: 0 errores, 22 advertencias (código heredado del kit).

| Archivo                               | Casos | Pasaron | Fallaron |
| ------------------------------------- | ----- | ------- | -------- |
| scripts/mfe/cli.test.mjs              | 29    | 29      | 0        |
| src/bootstrap.test.tsx                | 9     | 9       | 0        |
| src/config/brand-files.test.ts        | 2     | 2       | 0        |
| src/config/brand.test.ts              | 15    | 15      | 0        |
| src/config/env.test.ts                | 13    | 13      | 0        |
| src/config/guardian-env.test.ts       | 4     | 4       | 0        |
| src/config/runtime.test.ts            | 5     | 5       | 0        |
| src/federation/remotes.test.ts        | 5     | 5       | 0        |
| src/federation/runtime-loader.test.ts | 2     | 2       | 0        |
| src/i18n/i18n.test.tsx                | 9     | 9       | 0        |
| src/i18n/overrides.test.ts            | 6     | 6       | 0        |
| src/layouts/guardian-console.test.tsx | 4     | 4       | 0        |
| src/lib/api.test.ts                   | 10    | 10      | 0        |
| src/lib/path.test.ts                  | 3     | 3       | 0        |
| src/lib/telemetry.test.ts             | 3     | 3       | 0        |
| src/modules/compose.test.ts           | 9     | 9       | 0        |
| src/modules/registry.test.tsx         | 6     | 6       | 0        |
| src/router/routes.test.tsx            | 17    | 17      | 0        |

## E2E (Playwright, Chromium, sesión simulada con MSW, preview en 5300)

Totales: 18 pasaron, 0 fallaron, 0 omitidos, 0 inestables.

| Spec                 | Caso                                                                        | Estado |
| -------------------- | --------------------------------------------------------------------------- | ------ |
| a11y-session.spec.ts | login: sin problemas básicos de accesibilidad                               | pasó   |
| a11y-session.spec.ts | home, acerca de y 404: sin problemas básicos de accesibilidad               | pasó   |
| federation.spec.ts   | carga el remote, lo integra en la navegación y comparte la sesión           | pasó   |
| federation.spec.ts   | con el remote caído el shell arranca y muestra el módulo como no disponible | pasó   |
| federation.spec.ts   | un registro de remotes inválido no impide el arranque                       | pasó   |
| i18n-brand.spec.ts   | BRAND inline: título, tokens, data-knx-brand y logo                         | pasó   |
| i18n-brand.spec.ts   | BRAND_URL: descarga el JSON y aplica la marca                               | pasó   |
| i18n-brand.spec.ts   | si hay BRAND y BRAND_URL gana BRAND                                         | pasó   |
| i18n-brand.spec.ts   | marca inválida o inexistente: log y marca por defecto, la app arranca       | pasó   |
| i18n-brand.spec.ts   | el menú se re-traduce al cambiar de idioma y la elección persiste           | pasó   |
| i18n-brand.spec.ts   | DEFAULT_LOCALE=en arranca en inglés sin elección guardada                   | pasó   |
| i18n-brand.spec.ts   | overrides del operador: renombran el menú del módulo y el del shell         | pasó   |
| i18n-brand.spec.ts   | overrides inexistentes: se usan los textos base                             | pasó   |
| shell.spec.ts        | redirige al login, que ofrece solo guardian                                 | pasó   |
| shell.spec.ts        | ve el menú por grupos, cada pantalla y el enlace a guardian                 | pasó   |
| shell.spec.ts        | ruta inexistente muestra 404 propio                                         | pasó   |
| shell.spec.ts        | ve solo Operación y recibe 403 por URL directa                              | pasó   |
| shell.spec.ts        | desde el menú de usuario vuelve a exigir login                              | pasó   |

Logs de servicios: no hay backend ni compose; el único servicio es el preview de Vite, sin errores del servidor.

## Defectos

Ninguno abierto.

## Observaciones

- Una corrida e2e intermedia terminó con 9 de 18 casos fallidos; las cinco siguientes dieron 18 de 18. No se determinó la causa (no se conservaron los artefactos).
- Verificado con los MFE empaquetados en local (pnpm pack) como dependencia temporal, sin commitear: todavía no están publicados.

## Veredicto

APROBADO CON OBSERVACIONES: todo en verde en la última corrida; pendiente lo listado arriba.

## Segunda corrida: correcciones de revisión

Rama / commit: develop / 89748fc. Mismo entorno que la corrida anterior.

Cambio verificado: las librerías de konnectere pasan a `@konnectere/*` en npmjs y se ajusta la documentación.

typecheck, format check, build y presupuesto de tamaño en verde (js 538,95/666 KB gzip). `pnpm audit --prod`: sin vulnerabilidades conocidas. Con los MFE empaquetados en local como dependencia temporal, sin commitear.

Totales: 153 pasaron, 0 fallaron, de 153 (19 archivos; líneas 97,25%). E2E con sesión simulada en 5300: 18 de 18. Lint: 0 errores, 22 advertencias.

- `src/config/dockerfile.test.ts` (2 casos, nuevos): fallaron antes del cambio en el `Dockerfile` y pasan después.
- Los pasos `RUN` del `Dockerfile` se ejecutaron con `sh` y un `pnpm` simulado, con y sin secreto. La imagen no se
  construyó: no hay Docker en este entorno.

Veredicto: APROBADO CON OBSERVACIONES. Siguen abiertas las observaciones de la primera corrida.

## Tercera corrida: segunda revisión

Rama / commit: develop / 3d4559a. Windows 11, Node 24.24.0, pnpm 12.29.0, sin Docker.

typecheck, lint (0 errores, 0 advertencias), format check, build, presupuesto de tamaño (js 538,96/666 KB gzip), `check-forbidden` y `pnpm audit`
(nivel alto): en verde.

Totales: 153 pasaron, 0 fallaron, 0 omitidos, de 153 (19 archivos; líneas 97,26%). E2E con sesión simulada en 5300:
18 de 18. Con los MFE empaquetados en local como dependencia temporal, en un clon aparte, sin commitear.

Cambio verificado: se eliminan las 22 advertencias de lint y se ajusta la documentación.

Veredicto: APROBADO.

## Cuarta corrida: nombres en inglés

Rama / commit: develop / 02f1c51. Windows 11, Node 24.24.0, pnpm 12.29.0, sin Docker.

Cambio verificado: módulos, rutas, paquetes e identificadores pasan a inglés.

typecheck, lint (0 errores, 0 advertencias), format check, build, presupuesto de tamaño y verify:forbidden en verde. Con los MFE empaquetados en local como dependencia temporal, sin commitear.

Totales: 153 pasaron, 0 fallaron, de 153 (19 archivos). E2E con sesión simulada: 18 de 18.

Veredicto: APROBADO.
