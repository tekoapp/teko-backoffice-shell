import { useEffect, useId, useRef, useState } from 'react';
import type { NavItem } from '@konnectere/contracts';
import { Dialog, DialogContent, DialogDescription, DialogTitle, Icon } from '@konnectere/ui';
import { useShellT } from '@/i18n/use-shell-t';
import { ResultList } from './ResultList';
import { useSearchGroups } from './use-groups';
import { useListbox } from './use-listbox';

export interface GlobalSearchProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  navigation: readonly NavItem[];
  signOut: () => void;
}

/** Ctrl/Cmd + K abre y cierra el buscador desde cualquier pantalla. */
function useShortcut(open: boolean, onOpenChange: (open: boolean) => void) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'k' || !(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      onOpenChange(!open);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onOpenChange]);
}

/** Buscador global: pantallas, acciones y datos. El diálogo atrapa el foco, cierra con Esc y lo devuelve. */
export function GlobalSearch({ open, onOpenChange, ...source }: GlobalSearchProps) {
  const t = useShellT();
  const returnFocus = useRef<HTMLElement | null>(null);
  useShortcut(open, onOpenChange);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        hideClose
        className="top-[10vh] flex max-h-[80vh] w-[calc(100%-1.5rem)] max-w-xl translate-y-0 flex-col gap-0 overflow-hidden bg-popover p-0 text-popover-foreground"
        onOpenAutoFocus={() => {
          returnFocus.current = document.activeElement as HTMLElement | null;
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          returnFocus.current?.focus();
        }}
      >
        <DialogTitle className="sr-only">{t('palette.title')}</DialogTitle>
        <DialogDescription className="sr-only">{t('palette.description')}</DialogDescription>
        <SearchPanel {...source} close={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

type SearchPanelProps = Pick<GlobalSearchProps, 'navigation' | 'signOut'> & { close: () => void };

/** Contenido del diálogo (patrón combobox + listbox). Se monta al abrir: cada vez arranca sin consulta. */
function SearchPanel({ navigation, signOut, close }: SearchPanelProps) {
  const t = useShellT();
  const baseId = useId();
  const listId = `${baseId}-list`;
  const [query, setQuery] = useState('');
  const groups = useSearchGroups({ baseId, query, close, navigation, signOut });
  const options = groups.flatMap((group) => group.options);
  const { activeId, setActiveId, onKeyDown } = useListbox(options);

  return (
    <>
      <div className="flex items-center gap-2 border-b px-4">
        <Icon name="search" size={16} />
        <input
          type="text"
          role="combobox"
          aria-label={t('palette.title')}
          aria-expanded="true"
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={activeId}
          autoComplete="off"
          spellCheck={false}
          value={query}
          placeholder={t('palette.placeholder')}
          className="h-12 w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveId('');
          }}
          onKeyDown={onKeyDown}
        />
      </div>
      <ResultList
        id={listId}
        label={t('palette.results')}
        groups={groups}
        activeId={activeId}
        onHover={setActiveId}
      />
      <p role="status" className="sr-only">
        {t('palette.count', { count: options.length })}
      </p>
      {groups.length === 0 ? (
        <p className="px-4 py-6 text-center text-sm text-muted-foreground">{t('palette.empty')}</p>
      ) : null}
    </>
  );
}
