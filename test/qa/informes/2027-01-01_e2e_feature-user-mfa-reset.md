# Informe de pruebas: restablecer MFA (operations-web 0.2.0-beta.7)

| Dato          | Valor                                                               |
| ------------- | ------------------------------------------------------------------- |
| Fecha         | 2027-01-01                                                          |
| Rama / commit | feature/user-mfa-reset sobre d4f0516                                |
| Entorno       | Windows 11, local, Node 22.16.0, shell simulado con MSW             |
| Comando       | `vitest run --maxWorkers=2` · `playwright test <specs> --workers=1` |
| Ejecutor      | ejecución local automatizada                                        |

## Resultados

- Unitarias: 222 pasaron, 0 fallaron (31 archivos).
- E2E: 31 pasaron, 0 fallaron (`shell`, `a11y-session`, `federation`, `i18n-brand`, `palette`, `users`).
- Capturas de `users.spec.ts` (claro y oscuro, 1440 y 390) en `artefactos/user-mfa-reset/`.

## Desvíos y observaciones

Node local 22 (el repo pide 24). No se corrieron los e2e contra servicios reales. En `/operations/users` quedan
resaltadas en el menú «Operación» y «Usuarios», porque una ruta cuelga de la otra.

## Veredicto

APROBADO CON OBSERVACIONES.
