import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderShell } from '@/test/render';
import { setSession } from '@/test/auth-mock';

vi.mock('@/auth', async () => (await import('@/test/auth-mock')).authMock);

const URL_CONSOLE = 'http://localhost:8090';
const LABEL = 'Staff y roles (guardian)';
const nav = () => screen.findByRole('navigation', { name: 'Navegación principal' });

describe('enlace a la consola de guardian', () => {
  afterEach(() => vi.restoreAllMocks());

  it('platform:admin lo ve como enlace externo en pestaña nueva', async () => {
    setSession(['platform:admin']);

    renderShell({ modules: [], env: { GUARDIAN_CONSOLE_URL: URL_CONSOLE } });

    const link = within(await nav()).getByRole('link', { name: LABEL });
    expect(link).toHaveAttribute('href', URL_CONSOLE);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('sin platform:admin no aparece', async () => {
    setSession(['teko:dashboard.read']);

    renderShell({ modules: [], env: { GUARDIAN_CONSOLE_URL: URL_CONSOLE } });

    expect(within(await nav()).queryByText(LABEL)).not.toBeInTheDocument();
  });

  it('sin URL configurada no aparece', async () => {
    setSession(['platform:admin']);

    renderShell({ modules: [] });

    expect(within(await nav()).queryByText(LABEL)).not.toBeInTheDocument();
  });

  it('desde la paleta de comandos abre otra pestaña sin cambiar de ruta', async () => {
    const user = userEvent.setup();
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    setSession(['platform:admin']);
    const { router } = renderShell({ modules: [], env: { GUARDIAN_CONSOLE_URL: URL_CONSOLE } });
    await nav();

    await user.keyboard('{Control>}k{/Control}');
    await user.click(within(await screen.findByRole('dialog')).getByText(LABEL));

    expect(open).toHaveBeenCalledWith(URL_CONSOLE, '_blank', 'noopener,noreferrer');
    expect(router.state.location.pathname).toBe('/');
  });
});
