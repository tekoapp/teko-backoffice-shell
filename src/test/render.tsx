import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router';
import { createEventBus, type KonnectereModule } from '@konnectere/contracts';
import { I18nProvider, ThemeProvider, TooltipProvider, type OverridesMap } from '@konnectere/ui';
import type { AppEnv } from '@/config/env';
import { indexNavLabels } from '@/i18n/nav-labels';
import type { ModuleFailure } from '@/modules/types';
import { createTestRouter } from '@/router/create-router';
import { ShellProvider } from '@/shell-context';

export const testEnv: AppEnv = {
  APP_NAME: 'TekoApp Backoffice Test',
  DEFAULT_BRAND: 'default',
  MF_ENABLED: false,
  REMOTES_URL: '/config/remotes.json',
  ENVIRONMENT: 'test',
  BASE_URL: '/',
  MOCKS: false,
  DEV: false,
};

export interface RenderShellOptions {
  modules: KonnectereModule[];
  failures?: ModuleFailure[];
  path?: string;
  /** Variables runtime que se suman a `testEnv`. */
  env?: Partial<AppEnv>;
  /** Idioma inicial de la i18n (por defecto `es`). */
  locale?: string;
  /** Overrides del operador: `{ [idioma]: { [namespace]: { clave: texto } } }`. */
  overrides?: OverridesMap;
}

export function renderShell({
  modules,
  failures = [],
  path = '/',
  env,
  locale = 'es',
  overrides,
}: RenderShellOptions) {
  const router = createTestRouter(modules, failures, [path]);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const events = createEventBus();
  const view = render(
    <I18nProvider locale={locale} disablePersistence {...(overrides ? { overrides } : {})}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider disablePersistence>
          <TooltipProvider>
            <ShellProvider
              value={{
                env: { ...testEnv, ...env },
                modules,
                failures,
                events,
                navLabels: indexNavLabels(modules, locale),
              }}
            >
              <RouterProvider router={router} />
            </ShellProvider>
          </TooltipProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </I18nProvider>,
  );
  return { ...view, router, queryClient, events };
}
