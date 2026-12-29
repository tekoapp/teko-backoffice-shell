# Arquitectura de teko-backoffice-shell

Decisiones propias del backoffice (piezas, registros, puertos y desvíos del kit): [docs/decisiones-teko.md](docs/decisiones-teko.md).

## Responsabilidades

El shell es un host **estático y sin datos propios**. Hace sólo lo transversal: composición de módulos, sesión,
layout, navegación, permisos y configuración runtime. Toda UI de negocio vive en los MFE y sale de
`@konnectere/ui`.

## Flujo de arranque (`src/main.tsx` -> `src/bootstrap.ts`)

1. `readEnv()` valida `window.__KNX_ENV__` con zod (`EnvError` -> pantalla de error de arranque).
2. Con `VITE_MOCKS=true` arranca MSW.
3. `bootstrap(env)`:
   - toma los manifests de `modules/registry.ts`;
   - con `MF_ENABLED`, descarga `REMOTES_URL`, lo valida (`RemoteRegistry`) y carga cada remote habilitado con
     `loadRemote('<id>/module')` en paralelo, con timeout; los fallos se acumulan como `ModuleFailure`;
   - `validateModules` aplica `moduleSchema` del contrato y descarta inválidos o con `id`/`basePath` duplicados;
   - `initModules` ejecuta `init(ctx)` aislando fallos; el módulo que falla sale de la lista y se informa.
4. `createAppRouter` arma el data router (`router/routes.tsx`) y se monta el árbol de providers:
   `QueryClient` > `ThemeProvider` > `ShellProvider` > `SessionProvider` (de auth-web) > `RouterProvider`.

## Composición de rutas

```
RootLayout (Outlet + Toaster)
├─ [módulo:public]  rutas públicas de cada módulo (login, recuperación...)
└─ RequireAuth > MainLayout (AppShell, Sidebar, Topbar, paleta de comandos)
   ├─ /  (home)   /about   /forbidden
   ├─ [módulo:private]  rutas privadas; las que cubre un NavItem con `permission` van dentro de RequirePermission
   ├─ /<id-caído>/*  aviso de módulo no disponible
   └─ *  (404)
```

Cada `[módulo:*]` es una ruta sin path con `element: <ModuleOutlet/>` (Suspense) y `errorElement: <ModuleError/>`: los
errores de render o de loaders de un módulo no suben más allá de él, así que layout y navegación permanecen.
Un `NavItem` con `permission` protege su ruta y todas las que cuelgan de su path (prefijo más largo).

## Decisiones

- **Un solo registro** (`registry.ts`) en lugar de tres archivos (rutas, menú, permisos): el manifest es la fuente.
- **Costura `@/auth`**: el shell importa `@konnectere/auth-web` sólo desde un archivo; los tests la sustituyen.
- **HTTP**: `createFetchHttpClient` del contrato con un `fetch` envuelto (`lib/api.ts`) que centraliza 401 y avisos.
  Una cabecera interna (`X-Knx-Silent`, se elimina antes de enviar) permite llamadas sin toast.
- **Sin notificaciones**: el backoffice no usa el servicio de contenido del kit (ni campana ni push).
- **Config runtime**: una sola imagen; `env.js` se genera al arrancar (`docker/18-knx-config.envsh`) y los orígenes
  de `remotes.json` se vuelcan a la CSP. `style-src 'unsafe-inline'` es necesario porque `@konnectere/ui` inyecta
  estilos de marca y sonner usa estilos en línea.
- **Module Federation**: el plugin se incluye siempre en el build (necesita el scope compartido); la carga de remotes
  (`federation/runtime-loader.ts`) es un import dinámico que sólo se ejecuta con `MF_ENABLED=true`.

## Seguridad

Token fuera del navegador (cookie `tkb_sid` httpOnly, `__Host-` en producción); CSRF double-submit
(`tkb_csrf` + `X-CSRF-Token`) en métodos no seguros; el enlace externo a guardian solo admite http(s) y abre con
`noopener`; CSP sin `unsafe-eval`; contenedor non-root.
