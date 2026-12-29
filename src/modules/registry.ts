import type { KonnectereModule } from '@konnectere/contracts';
import { authModule } from '@/auth';
import { withGuardianLogin } from './guardian-login';
// mfe:imports:start
import { operationsModule } from '@tekoapp/operations-web';
import { financeModule } from '@tekoapp/finance-web';
import { catalogsModule } from '@tekoapp/catalogs-web';
// mfe:imports:end

/**
 * ÚNICO punto para agregar un MFE en build-time. Se mantiene con `pnpm mfe:add <id>` (instala el paquete,
 * agrega el import y el registro entre los marcadores `mfe:*`; ver README). Navegación, rutas, permisos y contexto
 * salen solos del manifest. Para modo Module Federation en runtime ver `/config/remotes.json` (README).
 */
export const registeredModules: readonly KonnectereModule[] = [
  withGuardianLogin(authModule),
  // mfe:modules:start
  operationsModule,
  financeModule,
  catalogsModule,
  // mfe:modules:end
];
