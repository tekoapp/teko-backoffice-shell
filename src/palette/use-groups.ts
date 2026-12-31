import { useNavigate } from 'react-router';
import type { NavItem } from '@konnectere/contracts';
import { toast } from '@konnectere/ui';
import { useSession } from '@/auth';
import { useShellT } from '@/i18n/use-shell-t';
import type { PaletteResult } from './contribution';
import { filterEntries } from './match';
import { addRecent, readRecent } from './recent';
import { useDataSearch, type ProviderState } from './use-data-search';
import { usePaletteEntries, type PaletteEntry } from './use-entries';

export interface SearchOption {
  id: string;
  label: string;
  detail?: string | undefined;
  icon?: string | undefined;
  select: () => void;
}

export interface SearchGroup {
  id: string;
  label: string;
  options: SearchOption[];
  /** Cargando, sin coincidencias o error del grupo. */
  status?: string | undefined;
}

interface Options {
  baseId: string;
  query: string;
  close: () => void;
  navigation: readonly NavItem[];
  signOut: () => void;
}

/** Cómo se elige un resultado de datos: su pantalla si la tiene; si no, se copia su texto. */
function useResultSelection() {
  const navigate = useNavigate();
  const t = useShellT();
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t('palette.copied', { text }));
    } catch {
      toast.error(t('palette.copyFailed'));
    }
  };
  return (result: PaletteResult) => {
    if (result.path) void navigate(result.path);
    else if (result.copyText) void copy(result.copyText);
  };
}

function useStatusText() {
  const t = useShellT();
  return ({ status, results }: ProviderState) => {
    if (status === 'loading') return t('palette.searching');
    if (status === 'error') return t('palette.searchError');
    return results.length === 0 ? t('palette.noData') : undefined;
  };
}

/** Grupos visibles para la consulta: recientes, pantallas, acciones y un grupo por buscador de datos. */
export function useSearchGroups({ baseId, query, close, navigation, signOut }: Options) {
  const t = useShellT();
  const { session } = useSession();
  const userId = session?.userId ?? '';
  const { screens, actions, providers } = usePaletteEntries({ navigation, signOut });
  const data = useDataSearch(providers, query);
  const selectResult = useResultSelection();
  const statusText = useStatusText();

  const choose = (then: () => void) => () => {
    close();
    then();
  };
  const entryOption =
    (group: string) =>
    (entry: PaletteEntry): SearchOption => ({
      id: `${baseId}-${group}-${entry.key}`,
      label: entry.label,
      detail: entry.hint,
      icon: entry.icon,
      select: choose(() => {
        addRecent(userId, entry.key);
        entry.run();
      }),
    });

  const all = [...screens, ...actions];
  // Solo lo que la sesión sigue viendo: un reciente sin permiso desaparece.
  const recent = query.trim()
    ? []
    : readRecent(userId).flatMap((key) => all.filter((entry) => entry.key === key));
  const groups: SearchGroup[] = [
    { id: 'recent', label: t('palette.recent'), options: recent.map(entryOption('recent')) },
    {
      id: 'screens',
      label: t('palette.screens'),
      options: filterEntries(screens, query).map(entryOption('screens')),
    },
    {
      id: 'actions',
      label: t('palette.actions'),
      options: filterEntries(actions, query).map(entryOption('actions')),
    },
    ...data.map(({ provider, ...state }) => ({
      id: provider.id,
      label: provider.label,
      status: statusText(state),
      options: state.results.map((result) => ({
        id: `${baseId}-${provider.id}-${result.id}`,
        label: result.title,
        detail: result.subtitle,
        select: choose(() => selectResult(result)),
      })),
    })),
  ];

  return groups.filter((group) => group.options.length > 0 || group.status);
}
