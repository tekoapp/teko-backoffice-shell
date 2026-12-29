# Informe de pruebas: teko-backoffice-shell

| Dato     | Valor                                                                     |
| -------- | ------------------------------------------------------------------------- |
| Fecha    | 2026-12-29                                                                |
| Rama     | feat/guardian-e2e                                                         |
| Entorno  | Windows 11, local, Node 24.24.0, pnpm 12.29.0, Docker (compose `tkb-e2e`) |
| Comandos | `pnpm test`, `pnpm e2e`, `pnpm e2e:stack`, `pnpm e2e:real`                |
| Ejecutor | agente implementador                                                      |

## Unitarias

177 pasaron de 177 (24 archivos). Cobertura de líneas 97,22 %.

## e2e con sesión simulada

19 pasaron de 19.

## e2e real (guardian 1.12.1 y auth-bff local; sin core-bff)

2 pasaron de 2.

| Caso                                                                                | Resultado |
| ----------------------------------------------------------------------------------- | --------- |
| Login automático a guardian, contraseña y TOTP, Panel, logout en guardian           | OK        |
| `teko-lectura` ve solo Operación y recibe el aviso de acceso denegado en `/finance` | OK        |

El bootstrap de guardian se corrió dos veces sobre los mismos volúmenes (la segunda, idempotente).

## Defectos

Encontrados y corregidos durante la corrida: la segunda ejecución del bootstrap fallaba al releer el catálogo y al
actualizar el cliente; la sonda de salud de auth-bff apuntaba a una ruta inexistente.

## Observaciones

- Sin core-bff: el smoke verifica títulos y permisos, no datos.
- Quedan para el e2e cruzado: finanzas, catálogos, sesión vencida y el 403 del core.

## Veredicto

APROBADO CON OBSERVACIONES: en verde; falta el e2e cruzado con el core.

## Segunda corrida: nombre del staff

Con auth-bff tomando el nombre desde `userinfo`, el menú muestra el nombre: humo `@real` 2 de 2. APROBADO.
