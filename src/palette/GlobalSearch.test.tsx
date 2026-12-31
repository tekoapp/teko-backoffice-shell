/**
 * Suite: buscador global en el shell (permisos, teclado, acciones, datos y recientes)
 * Tipo: integración de componentes   Prioridad: P1
 * Precondiciones: sesión simulada y módulos ficticios; sin red.
 */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { defineModule, type KonnectereModule } from '@konnectere/contracts';
import { defineMessages } from '@konnectere/ui';
import { setSession, sessionState } from '@/test/auth-mock';
import { renderShell } from '@/test/render';

vi.mock('@/auth', async () => (await import('@/test/auth-mock')).authMock);

defineMessages('shop', {
  es: { 'palette.new': 'Crear producto', 'palette.people': 'Personas' },
  en: { 'palette.new': 'Create product', 'palette.people': 'People' },
});

const search = vi.fn(async (_term: string, _options: { signal: AbortSignal }) => [
  { id: '1', title: 'Ana Ruiz', subtitle: 'ana@example.test', copyText: 'ana@example.test' },
  { id: '2', title: 'Ana Paz', path: '/shop/products' },
]);

const shop = Object.assign(
  defineModule({
    id: 'shop',
    displayName: 'Tienda',
    version: '1.0.0',
    basePath: '/shop',
    navigation: [
      {
        id: 'products',
        label: 'Categorías de producto',
        path: '/shop/products',
        permission: 'shop:products.read',
      },
      { id: 'secret', label: 'Auditoría', path: '/shop/audit', permission: 'shop:audit.read' },
    ],
    routes: {
      private: [
        { path: 'products', element: <h1>Productos</h1> },
        { path: 'products/new', element: <h1>Alta de producto</h1> },
      ],
    },
  }),
  {
    palette: {
      keywords: { products: ['mercadería'] },
      actions: [
        {
          id: 'new-product',
          label: 'Crear producto',
          labelKey: 'palette.new',
          path: '/shop/products/new',
          permission: 'shop:products.create',
        },
      ],
      searchProviders: [
        {
          id: 'people',
          label: 'Personas',
          labelKey: 'palette.people',
          permission: 'shop:people.read',
          search,
        },
      ],
    },
  },
) as KonnectereModule;

const ALL = ['shop:products.read', 'shop:products.create', 'shop:people.read'] as const;

beforeEach(() => {
  setSession([...ALL]);
  localStorage.clear();
  search.mockClear();
});

async function openSearch(options: Partial<Parameters<typeof renderShell>[0]> = {}) {
  const view = renderShell({ modules: [shop], ...options });
  const user = userEvent.setup();
  await user.keyboard('{Control>}k{/Control}');
  const input = await screen.findByRole('combobox');
  return { ...view, user, input };
}

const optionNames = () => screen.queryAllByRole('option').map((option) => option.textContent);
const selected = () => screen.getByRole('option', { selected: true });

describe('buscador global', () => {
  it('se abre con el botón de la barra y con Ctrl+K, se cierra con Esc y devuelve el foco', async () => {
    renderShell({ modules: [shop] });
    const user = userEvent.setup();
    const button = screen.getByRole('button', { name: 'Buscar…' });

    await user.click(button);
    expect(await screen.findByRole('combobox')).toHaveFocus();
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(button).toHaveFocus();

    await user.keyboard('{Meta>}k{/Meta}');
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await user.keyboard('{Control>}k{/Control}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('agrupa pantallas y acciones y oculta lo que la sesión no puede ver', async () => {
    setSession(['shop:products.read']);
    const { user, input } = await openSearch();

    const screens = screen.getByRole('group', { name: 'Pantallas' });
    expect(within(screens).getByRole('option', { name: /Categorías de producto/ })).toBeVisible();
    expect(within(screens).getByRole('option', { name: 'Mi perfil' })).toBeVisible();
    expect(screen.queryByRole('option', { name: /Auditoría/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Crear producto' })).not.toBeInTheDocument();
    await user.type(input, 'ana');
    expect(screen.queryByRole('group', { name: 'Personas' })).not.toBeInTheDocument();
  });

  it('no repite el perfil si el menú ya lo trae', async () => {
    const account = defineModule({
      id: 'account',
      displayName: 'Cuenta',
      version: '1.0.0',
      basePath: '/auth',
      navigation: [{ id: 'profile', label: 'Perfil', path: '/auth/profile' }],
      routes: { private: [] },
    });

    await openSearch({ modules: [account] });

    expect(screen.getByRole('option', { name: 'Perfil' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Mi perfil' })).not.toBeInTheDocument();
  });

  it('encuentra sin acentos y por sinónimo', async () => {
    const { user, input } = await openSearch();

    await user.type(input, 'categorias');
    expect(optionNames()).toEqual(['Categorías de producto']);
    await user.clear(input);
    await user.type(input, 'mercaderia');
    expect(optionNames()).toEqual(['Categorías de producto']);
  });

  it('se recorre con el teclado anunciando la opción activa y navega con Enter', async () => {
    const { user, input, router } = await openSearch();
    const options = screen.getAllByRole('option');

    expect(input).toHaveAttribute('aria-activedescendant', options[0]?.id);
    await user.keyboard('{ArrowDown}');
    expect(input).toHaveAttribute('aria-activedescendant', options[1]?.id);
    await user.keyboard('{ArrowUp}{ArrowUp}');
    expect(selected()).toBe(options.at(-1));
    await user.keyboard('{Home}');
    expect(selected()).toBe(options[0]);
    await user.keyboard('{End}');
    expect(selected()).toBe(options.at(-1));
    await user.type(input, 'categ');
    await user.keyboard('{Enter}');

    expect(router.state.location.pathname).toBe('/shop/products');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('ejecuta la acción del módulo y la recuerda como reciente', async () => {
    const { user, input, router } = await openSearch();

    await user.type(input, 'crear prod');
    await user.keyboard('{Enter}');
    expect(router.state.location.pathname).toBe('/shop/products/new');

    await user.keyboard('{Control>}k{/Control}');
    const recent = await screen.findByRole('group', { name: 'Recientes' });
    expect(within(recent).getByRole('option', { name: 'Crear producto' })).toBeInTheDocument();
  });

  it('un reciente sin permiso deja de mostrarse', async () => {
    localStorage.setItem('knx:palette:recent:u1', JSON.stringify(['action:new-product']));
    setSession(['shop:products.read']);

    await openSearch();

    expect(screen.queryByRole('group', { name: 'Recientes' })).not.toBeInTheDocument();
  });

  it('cambia el tema y el idioma, y los textos del módulo se traducen', async () => {
    const { user, input } = await openSearch();

    await user.type(input, 'tema');
    await user.keyboard('{Enter}');
    expect(document.documentElement).toHaveClass('dark');

    await user.keyboard('{Control>}k{/Control}');
    await user.type(await screen.findByRole('combobox'), 'idioma');
    await user.keyboard('{Enter}');
    await user.keyboard('{Control>}k{/Control}');

    expect(await screen.findByRole('option', { name: 'Create product' })).toBeInTheDocument();
  });

  it('cierra la sesión desde una acción', async () => {
    const { user, input, router } = await openSearch();

    await user.type(input, 'salir');
    await user.keyboard('{Enter}');

    expect(sessionState.logout).toHaveBeenCalledOnce();
    expect(router.state.location.pathname).toBe('/auth/logged-out');
  });

  it('muestra los datos con su estado y copia el correo del que no tiene pantalla', async () => {
    const { user, input } = await openSearch();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText');

    await user.type(input, 'ana');
    const people = screen.getByRole('group', { name: 'Personas' });
    expect(within(people).getByText('Buscando…')).toBeInTheDocument();
    await within(people).findByRole('option', { name: /Ana Ruiz/ });
    await user.keyboard('{Enter}');

    expect(writeText).toHaveBeenCalledWith('ana@example.test');
    expect(await screen.findByText('Copiado: ana@example.test')).toBeInTheDocument();
    expect(localStorage.getItem('knx:palette:recent:u1')).toBeNull();
  });

  it('un dato con pantalla de detalle navega', async () => {
    const { user, input, router } = await openSearch();

    await user.type(input, 'ana');
    await user.click(await screen.findByRole('option', { name: 'Ana Paz' }));

    expect(router.state.location.pathname).toBe('/shop/products');
  });

  it('avisa cuando no hay coincidencias o la consulta falla', async () => {
    search.mockRejectedValueOnce(new Error('caído'));
    const { user, input } = await openSearch();

    await user.type(input, 'zzz');
    expect(await screen.findByText('No se pudo buscar. Probá de nuevo.')).toBeInTheDocument();

    search.mockResolvedValueOnce([]);
    await user.type(input, 'z');
    expect(await screen.findByText('Sin coincidencias')).toBeInTheDocument();
  });

  it('sin resultados ni buscadores lo dice', async () => {
    setSession([]);
    const { user, input } = await openSearch();

    await user.type(input, 'qqqq');

    expect(screen.getByText('Sin resultados')).toBeInTheDocument();
  });
});
