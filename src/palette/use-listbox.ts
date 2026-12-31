import { useEffect, useState, type KeyboardEvent } from 'react';
import type { SearchOption } from './use-groups';

/**
 * Opción activa de la lista mientras el foco queda en el combobox (`aria-activedescendant`). Se guarda por `id`: los
 * datos que llegan tarde no mueven la selección.
 */
export function useListbox(options: readonly SearchOption[]) {
  const [activeId, setActiveId] = useState('');
  const active = options.find((option) => option.id === activeId) ?? options[0];
  const currentId = active?.id;

  useEffect(() => {
    // Sin desplazamiento animado: no hay movimiento que reducir.
    if (currentId) document.getElementById(currentId)?.scrollIntoView?.({ block: 'nearest' });
  }, [currentId]);

  const move = (to: number) => {
    const next = options[(to + options.length) % options.length];
    if (next) setActiveId(next.id);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const index = active ? options.indexOf(active) : -1;
    const handlers: Record<string, () => void> = {
      ArrowDown: () => move(index + 1),
      ArrowUp: () => move(index - 1),
      Home: () => move(0),
      End: () => move(options.length - 1),
      Enter: () => active?.select(),
    };
    const handler = handlers[event.key];
    if (!handler || event.nativeEvent.isComposing) return;
    event.preventDefault();
    handler();
  };

  return { activeId: currentId, setActiveId, onKeyDown };
}
