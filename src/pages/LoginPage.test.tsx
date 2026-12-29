import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '@konnectere/ui';
import { isLeaving, leaveTo, stay } from '@/lib/leave';
import { LoginPage } from './LoginPage';

const session = vi.hoisted(() => ({
  status: 'anonymous' as 'loading' | 'anonymous' | 'authenticated' | 'error',
  refresh: vi.fn(async () => undefined),
}));
const assign = vi.hoisted(() => vi.fn());

vi.mock('@/auth', () => ({
  useSession: () => ({
    status: session.status,
    refresh: session.refresh,
    client: {
      loginUrl: (id: string, returnTo?: string) =>
        ['/api/auth/v1/login', id, ...(returnTo ? [encodeURIComponent(returnTo)] : [])].join('/'),
    },
  }),
}));
vi.mock('@/lib/navigate', () => ({ assignLocation: assign }));

function show(path: string) {
  const router = createMemoryRouter(
    [
      { path: '/auth/login', element: <LoginPage /> },
      { path: '*', element: <h1>Destino</h1> },
    ],
    { initialEntries: [path] },
  );
  render(
    <I18nProvider locale="es" disablePersistence>
      <RouterProvider router={router} />
    </I18nProvider>,
  );
  return router;
}

describe('LoginPage', () => {
  beforeEach(() => {
    session.status = 'anonymous';
  });
  afterEach(() => {
    stay();
    vi.clearAllMocks();
  });

  it('sin sesión va directo a guardian, una sola vez y sin botón intermedio', () => {
    show('/auth/login?returnTo=%2Ffinance');

    expect(assign).toHaveBeenCalledExactlyOnceWith('/api/auth/v1/login/guardian/%2Ffinance');
    expect(screen.getByText('Redirigiendo a guardian…')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it.each(['https://otro.test', '//otro.test', '/auth/logged-out'])(
    'descarta el returnTo %s',
    (returnTo) => {
      show(`/auth/login?returnTo=${encodeURIComponent(returnTo)}`);

      expect(assign).toHaveBeenCalledExactlyOnceWith('/api/auth/v1/login/guardian');
    },
  );

  it.each([
    ['invalid_state', 'El intento de ingreso venció. Volvé a intentarlo.'],
    ['access_denied', 'Se canceló el ingreso en guardian.'],
    ['forbidden', 'Tu usuario no puede ingresar. Consultá con un administrador.'],
    ['rate_limited', 'Demasiados intentos. Esperá un momento y volvé a probar.'],
    ['provider_unavailable', 'guardian no está respondiendo. Probá de nuevo en unos minutos.'],
    ['algo_raro', 'No pudimos iniciar tu sesión. Volvé a intentarlo.'],
  ])('con error=%s muestra el mensaje y no redirige solo', async (code, message) => {
    const user = userEvent.setup();

    show(`/auth/login?error=${code}`);

    expect(screen.getByText(message)).toBeInTheDocument();
    expect(assign).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(assign).toHaveBeenCalledExactlyOnceWith('/api/auth/v1/login/guardian');
  });

  it('con sesión vigente navega al destino', () => {
    session.status = 'authenticated';

    const router = show('/auth/login?returnTo=%2Ffinance');

    expect(router.state.location.pathname).toBe('/finance');
    expect(assign).not.toHaveBeenCalled();
  });

  it('si no puede leer la sesión ofrece reintentar sin salir de la app', async () => {
    session.status = 'error';
    const user = userEvent.setup();

    show('/auth/login');
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(session.refresh).toHaveBeenCalledTimes(1);
    expect(assign).not.toHaveBeenCalled();
  });

  it('no pisa una salida en curso, como el logout en guardian', () => {
    leaveTo('http://idp.test/oauth2/logout');
    assign.mockClear();

    show('/auth/login');

    expect(isLeaving()).toBe(true);
    expect(assign).not.toHaveBeenCalled();
  });
});
