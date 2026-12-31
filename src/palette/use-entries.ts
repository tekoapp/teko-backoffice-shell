import { useMemo } from 'react';
import { useNavigate } from 'react-router';
import type { NavItem, Permission } from '@konnectere/contracts';
import { prepareNavItems, useI18n, useTheme } from '@konnectere/ui';
import { authPaths, useSession } from '@/auth';
import { lookupText } from '@/i18n/nav-labels';
import { useShellT } from '@/i18n/use-shell-t';
import { isExternalPath, openExternal } from '@/layouts/nav';
import { useShell } from '@/shell-context';
import { readContribution, type PaletteSearchProvider } from './contribution';

/** Pantalla o acción que se puede elegir en el buscador. */
export interface PaletteEntry {
  key: string;
  kind: 'screen' | 'action';
  label: string;
  /** Grupo del menú al que pertenece. */
  hint?: string | undefined;
  icon?: string | undefined;
  keywords: readonly string[];
  run: () => void;
}

/** Sinónimos de las pantallas y acciones propias del shell, en los idiomas que trae. */
const SHELL_KEYWORDS: Readonly<Record<string, readonly string[]>> = {
  'shell-home': ['inicio', 'home', 'portada'],
  'shell-about': ['acerca de', 'about', 'versión', 'build'],
  'shell-profile': ['perfil', 'cuenta', 'profile', 'account'],
  'shell-guardian-console': ['staff', 'roles', 'permisos', 'usuarios internos', 'permissions'],
  theme: ['tema', 'oscuro', 'claro', 'apariencia', 'theme', 'dark', 'light'],
  locale: ['idioma', 'lengua', 'language'],
  logout: ['salir', 'cerrar sesión', 'logout', 'sign out'],
};

/** Lo que necesitan las tres listas: permisos de la sesión, aportes de los módulos, textos y navegación. */
function usePaletteContext() {
  const { hasPermission } = useSession();
  const { modules } = useShell();
  const { locale, fallbackLocale, overrides } = useI18n();
  const navigate = useNavigate();
  const contributions = useMemo(
    () => modules.map((module) => ({ module, palette: readContribution(module) })),
    [modules],
  );
  return {
    contributions,
    can: (permission: Permission | Permission[] | undefined) =>
      permission === undefined || hasPermission(permission),
    textOf: (ns: string, item: { label: string; labelKey?: string | undefined }) =>
      (item.labelKey && lookupText({ locale, fallbackLocale, overrides }, ns, item.labelKey)) ||
      item.label,
    go: (path: string) => () => (isExternalPath(path) ? openExternal(path) : void navigate(path)),
  };
}

type PaletteContext = ReturnType<typeof usePaletteContext>;

/** Las pantallas salen del mismo árbol, y con el mismo filtro de permisos, que el menú lateral. */
function useScreens(
  { contributions, can, go }: PaletteContext,
  navigation: readonly NavItem[],
): PaletteEntry[] {
  const t = useShellT();
  const synonyms = new Map<string, readonly string[]>(
    contributions.flatMap(({ palette }) => Object.entries(palette.keywords ?? {})),
  );
  const screen = (item: NavItem, hint?: string): PaletteEntry => ({
    key: `screen:${item.id}`,
    kind: 'screen',
    label: item.label,
    hint,
    icon: item.icon,
    keywords: [
      ...(SHELL_KEYWORDS[item.id] ?? []),
      ...(synonyms.get(item.id) ?? []),
      ...(hint ? [hint] : []),
    ],
    run: go(item.path),
  });
  const walk = (items: readonly NavItem[], hint?: string): PaletteEntry[] =>
    items.flatMap((item) => [screen(item, hint), ...walk(item.children ?? [], item.label)]);
  const profile = { id: 'shell-profile', path: authPaths.profile, icon: 'user' };

  const visible = prepareNavItems([...navigation], (item) => can(item.permission));
  const linked = (items: readonly NavItem[]): boolean =>
    items.some((item) => item.path === profile.path || linked(item.children ?? []));

  // El perfil se suma solo si el menú no lo trae ya (el módulo de cuenta suele publicarlo).
  return [
    ...walk(visible),
    ...(linked(visible) ? [] : [screen({ ...profile, label: t('userMenu.profile') })]),
  ];
}

type ActionInput = Pick<PaletteEntry, 'label' | 'run' | 'keywords' | 'icon'> & { id: string };

const action = ({ id, ...rest }: ActionInput): PaletteEntry => ({
  ...rest,
  key: `action:${id}`,
  kind: 'action',
});

const languageName = (code: string) =>
  new Intl.DisplayNames([code], { type: 'language' }).of(code) ?? code;

/** Acciones que aportan los módulos, filtradas por permiso. */
function moduleActions({ contributions, can, textOf, go }: PaletteContext): PaletteEntry[] {
  return contributions.flatMap(({ module, palette }) =>
    (palette.actions ?? [])
      .filter((item) => can(item.permission))
      .map((item) =>
        action({
          id: item.id,
          label: textOf(module.id, item),
          run: go(item.path),
          keywords: item.keywords ?? [],
          icon: item.icon,
        }),
      ),
  );
}

/** Acciones propias del shell: tema, idioma y cierre de sesión. */
function useShellActions(signOut: () => void): PaletteEntry[] {
  const { locale, setLocale, supportedLocales } = useI18n();
  const { resolvedMode, toggleMode } = useTheme();
  const t = useShellT();
  const languages = supportedLocales
    .filter((code) => code !== locale)
    .map((code) =>
      action({
        id: `locale-${code}`,
        label: t('palette.locale', { language: languageName(code) }),
        run: () => setLocale(code),
        keywords: SHELL_KEYWORDS.locale ?? [],
      }),
    );
  return [
    action({
      id: 'theme',
      label: t(resolvedMode === 'dark' ? 'palette.theme.light' : 'palette.theme.dark'),
      run: toggleMode,
      keywords: SHELL_KEYWORDS.theme ?? [],
    }),
    ...languages,
    action({
      id: 'logout',
      label: t('palette.logout'),
      run: signOut,
      keywords: SHELL_KEYWORDS.logout ?? [],
    }),
  ];
}

interface Options {
  /** Árbol de navegación completo (el mismo del menú lateral). */
  navigation: readonly NavItem[];
  signOut: () => void;
}

/** Pantallas y acciones que ve la sesión actual, y los buscadores de datos habilitados. */
export function usePaletteEntries({ navigation, signOut }: Options) {
  const context = usePaletteContext();
  const screens = useScreens(context, navigation);
  const actions = [...moduleActions(context), ...useShellActions(signOut)];
  const providers: PaletteSearchProvider[] = context.contributions.flatMap(({ module, palette }) =>
    (palette.searchProviders ?? [])
      .filter((provider) => context.can(provider.permission))
      .map((provider) => ({
        id: provider.id,
        label: context.textOf(module.id, provider),
        search: provider.search,
      })),
  );

  return { screens, actions, providers };
}
