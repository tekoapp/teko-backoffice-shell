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
