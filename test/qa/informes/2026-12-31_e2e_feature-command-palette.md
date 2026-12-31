# Informe de pruebas: buscador global (Ctrl/Cmd + K)

| Dato          | Valor                                                                                                             |
| ------------- | ----------------------------------------------------------------------------------------------------------------- |
| Fecha         | 2026-12-31                                                                                                        |
| Rama / commit | feature/command-palette sobre 6fcc75b                                                                             |
| Entorno       | Windows 11, local, Node 22.16.0, pnpm 12.29.0, Chromium de Playwright, shell con MSW e identidad TekoApp, `es-PY` |
| Comando       | `vitest run --coverage --maxWorkers=2` y `playwright test palette --workers=1`                                    |
| Ejecutor      | ejecución local automatizada                                                                                      |

## Unitarias y de componentes

| Archivo                               | Casos | Pasaron | Fallaron |
| ------------------------------------- | ----- | ------- | -------- |
| scripts/guardian/core-env.test.mjs    | 2     | 2       | 0        |
| scripts/guardian/desired.test.mjs     | 6     | 6       | 0        |
| scripts/guardian/env-file.test.mjs    | 1     | 1       | 0        |
| scripts/guardian/totp.test.mjs        | 5     | 5       | 0        |
| scripts/mfe/cli.test.mjs              | 29    | 29      | 0        |
| scripts/vercel/output.test.mjs        | 7     | 7       | 0        |
| src/bootstrap.test.tsx                | 9     | 9       | 0        |
| src/config/brand-files.test.ts        | 2     | 2       | 0        |
| src/config/brand.test.ts              | 15    | 15      | 0        |
| src/config/dockerfile.test.ts         | 2     | 2       | 0        |
| src/config/env.test.ts                | 13    | 13      | 0        |
| src/config/guardian-env.test.ts       | 4     | 4       | 0        |
| src/config/runtime.test.ts            | 5     | 5       | 0        |
| src/federation/remotes.test.ts        | 5     | 5       | 0        |
| src/federation/runtime-loader.test.ts | 2     | 2       | 0        |
| src/i18n/i18n.test.tsx                | 9     | 9       | 0        |
| src/i18n/overrides.test.ts            | 6     | 6       | 0        |
| src/layouts/guardian-console.test.tsx | 4     | 4       | 0        |
| src/lib/api.test.ts                   | 10    | 10      | 0        |
| src/lib/leave.test.ts                 | 2     | 2       | 0        |
| src/lib/path.test.ts                  | 3     | 3       | 0        |
| src/lib/telemetry.test.ts             | 3     | 3       | 0        |
| src/modules/compose.test.ts           | 9     | 9       | 0        |
| src/modules/registry.test.tsx         | 6     | 6       | 0        |
| src/pages/LoginPage.test.tsx          | 13    | 13      | 0        |
| src/palette/GlobalSearch.test.tsx     | 13    | 13      | 0        |
| src/palette/contribution.test.ts      | 7     | 7       | 0        |
| src/palette/match.test.ts             | 5     | 5       | 0        |
| src/palette/recent.test.ts            | 3     | 3       | 0        |
| src/palette/use-data-search.test.tsx  | 5     | 5       | 0        |
| src/router/routes.test.tsx            | 17    | 17      | 0        |

Totales: 222 pasaron, 0 fallaron, 0 omitidos, de 222. Cobertura de líneas: 97,9 %.

## E2E y capturas (`e2e/palette.spec.ts`)

| Caso                                                                      | Estado |
| ------------------------------------------------------------------------- | ------ |
| encuentra pantallas sin acentos, se maneja con teclado y devuelve el foco | PASÓ   |
| busca usuarios y copia el correo del elegido                              | PASÓ   |
| captura 1440 light: sin desborde ni faltas de accesibilidad               | PASÓ   |
| captura 1440 dark: sin desborde ni faltas de accesibilidad                | PASÓ   |
| captura 390 light: sin desborde ni faltas de accesibilidad                | PASÓ   |
| captura 390 dark: sin desborde ni faltas de accesibilidad                 | PASÓ   |
| no ofrece lo que el menú no muestra ni busca usuarios                     | PASÓ   |

Totales: 7 pasaron, 0 fallaron, 0 omitidos.

Capturas (claro y oscuro, 1440 y 390 px; sin versionar): `test/qa/informes/artefactos/command-palette/`.

## Defectos

Encontrados en las capturas y corregidos antes de este informe:

- UI-BO-001: el perfil salía dos veces («Perfil» del menú de cuenta y «Mi perfil» del shell).
- UI-BO-002: las entradas sin icono quedaban desalineadas.

## Logs de servicios

No se levantaron BFF, core ni guardian: los datos salen de MSW y el build se sirve con `vite preview`. Sin errores de
servidor que reportar.

## Desvíos y observaciones

- El resto de la suite e2e (shell, federación, marca e idiomas) se ejecuta en CI, no en esta corrida.
- En la revisión de accesibilidad con el diálogo abierto se omite la regla `single-main`: el diálogo modal oculta el
  resto de la página.
- El estado del usuario se muestra con el valor del core (`ACTIVE`, `INACTIVE`), sin traducir.
- No se probó contra el core real.

## Veredicto

APROBADO CON OBSERVACIONES.
