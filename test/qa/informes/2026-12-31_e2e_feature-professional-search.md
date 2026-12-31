# Informe de pruebas: buscador global, profesionales

| Dato          | Valor                                                                           |
| ------------- | ------------------------------------------------------------------------------- |
| Fecha         | 2026-12-31                                                                      |
| Rama / commit | feature/professional-search sobre 2c3537c                                       |
| Entorno       | Windows 11, local, Node 22.16.0, pnpm 12.29.0                                   |
| Comando       | `vitest run --maxWorkers=2` y `playwright test e2e/palette.spec.ts --workers=1` |
| Ejecutor      | ejecución local automatizada                                                    |

## Resultados

| Nivel                  | Casos | Pasaron | Fallaron |
| ---------------------- | ----- | ------- | -------- |
| Unitarias              | 222   | 222     | 0        |
| E2E del buscador (MSW) | 8     | 8       | 0        |

Nuevo: CP-BO-BUSQ-005 (buscar un profesional y ver su estado traducido, con `operations-web` 0.2.0-beta.5).

## Desvíos y observaciones

El e2e usa MSW: no se probó contra el BFF real. El permiso `professionals:read` se agregó al catálogo de la provisión
de guardian; en un entorno ya provisionado hay que volver a correrla para asignarlo a roles que no sean superadmin.

## Veredicto

APROBADO CON OBSERVACIONES.
