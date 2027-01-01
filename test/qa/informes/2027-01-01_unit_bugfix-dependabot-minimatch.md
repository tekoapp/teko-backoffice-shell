# Informe de ejecución QA — unit — dependabot-minimatch

| Campo        | Valor                                                                |
| ------------ | -------------------------------------------------------------------- |
| Fecha y hora | 2027-01-01 19:05                                                     |
| Repo         | teko-backoffice-shell                                                |
| Rama         | `bugfix/dependabot-minimatch`                                        |
| Commit       | `479e17e` (base de la ejecución)                                     |
| Entorno      | local (Windows), Node 22.16.0, pnpm 12.29.0                          |
| Comando      | `pnpm typecheck`, `pnpm lint`, `pnpm test` (2 workers), `pnpm build` |
| Ejecutor     | ejecución local automatizada                                         |

## 1. Resumen

| Archivos | Tests | Pasaron | Fallaron |
| -------: | ----: | ------: | -------: |
|       31 |   222 |     222 |        0 |

Tipos, lint y build: OK.

## 3. Defectos

Ninguno.

## 4. Desvíos

El repo pide Node >= 24 y se ejecutó con Node 22; el CI valida con la versión del repo. No se corrieron e2e de navegador ni tests de integración.

## 6. Veredicto

Apto para `develop`.
