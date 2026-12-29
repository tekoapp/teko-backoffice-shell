import type { KonnectereModule } from '@konnectere/contracts';
import { LoginPage } from '@/pages/LoginPage';

/**
 * Cambia la pantalla de login del módulo de autenticación del kit por la de redirección automática. Modifica el mismo
 * objeto porque el módulo se actualiza a sí mismo en `init` (idioma del menú).
 */
export function withGuardianLogin(module: KonnectereModule): KonnectereModule {
  module.routes.public = (module.routes.public ?? []).map((route) =>
    route.path === 'login' ? { ...route, element: <LoginPage /> } : route,
  );
  return module;
}
