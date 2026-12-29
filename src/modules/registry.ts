import type { KonnectereModule } from '@konnectere/contracts';
import { authModule } from '@/auth';
// mfe:imports:start
import { operacionModule } from '@tekoapp/operacion-web';
import { finanzasModule } from '@tekoapp/finanzas-web';
import { catalogosModule } from '@tekoapp/catalogos-web';
// mfe:imports:end

/**
 * ÚNICO punto para agregar un MFE en build-time. Se mantiene con `pnpm mfe:add <id>` (instala el paquete,
 * agrega el import y el registro entre los marcadores `mfe:*`; ver README). Navegación, rutas, permisos y contexto
 * salen solos del manifest. Para modo Module Federation en runtime ver `/config/remotes.json` (README).
 */
export const registeredModules: readonly KonnectereModule[] = [
  authModule,
  // mfe:modules:start
  operacionModule,
  finanzasModule,
  catalogosModule,
  // mfe:modules:end
];
