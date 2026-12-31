import { Icon } from '@konnectere/ui';
import type { SearchGroup, SearchOption } from './use-groups';

interface ResultListProps {
  id: string;
  label: string;
  groups: readonly SearchGroup[];
  activeId: string | undefined;
  onHover: (id: string) => void;
}

export function ResultList({ id, label, groups, activeId, onHover }: ResultListProps) {
  return (
    <div id={id} role="listbox" aria-label={label} className="min-h-0 flex-1 overflow-y-auto p-2">
      {groups.map((group) => (
        <div key={group.id} role="group" aria-labelledby={`${id}-${group.id}`}>
          <div
            id={`${id}-${group.id}`}
            role="presentation"
            className="px-2 py-1.5 text-xs font-medium text-muted-foreground"
          >
            {group.label}
          </div>
          {group.options.map((option) => (
            <Row
              key={option.id}
              option={option}
              selected={option.id === activeId}
              onHover={() => onHover(option.id)}
            />
          ))}
          {group.status ? (
            <div role="presentation" className="px-2 py-2 text-sm text-muted-foreground">
              {group.status}
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}

interface RowProps {
  option: SearchOption;
  selected: boolean;
  onHover: () => void;
}

function Row({ option, selected, onHover }: RowProps) {
  return (
    // El foco queda en el combobox: el teclado se maneja ahí con `aria-activedescendant`.
    <div
      id={option.id}
      role="option"
      tabIndex={-1}
      aria-selected={selected}
      className="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-2 text-sm select-none aria-selected:bg-muted aria-selected:shadow-[inset_2px_0_0_var(--color-primary)]"
      onMouseMove={onHover}
      onMouseDown={(event) => event.preventDefault()}
      onClick={option.select}
      onKeyDown={() => undefined}
    >
      {/* Columna fija: con o sin icono, los textos quedan alineados. */}
      <span aria-hidden className="flex w-4 shrink-0 justify-center">
        {option.icon ? <Icon name={option.icon} size={16} /> : null}
      </span>
      <span className="min-w-0 truncate">{option.label}</span>
      {option.detail ? (
        <span className="ml-auto min-w-0 truncate text-xs text-muted-foreground">
          {option.detail}
        </span>
      ) : null}
    </div>
  );
}
