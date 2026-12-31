import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PaletteResult, PaletteSearchProvider } from './contribution';

export const SEARCH_DEBOUNCE_MS = 250;
export const MIN_SEARCH_LENGTH = 2;

export interface ProviderState {
  status: 'loading' | 'done' | 'error';
  results: PaletteResult[];
}

interface State {
  term: string;
  byProvider: Record<string, ProviderState>;
}

const LOADING: ProviderState = { status: 'loading', results: [] };

/**
 * Consulta cada buscador cuando se deja de escribir. Cada consulta nueva cancela la anterior, y una respuesta que
 * llega tarde se descarta.
 */
export function useDataSearch(providers: readonly PaletteSearchProvider[], query: string) {
  const trimmed = query.trim();
  const term = trimmed.length >= MIN_SEARCH_LENGTH ? trimmed : '';
  const [state, setState] = useState<State>({ term: '', byProvider: {} });
  // La lista se arma en cada render; el efecto depende de qué buscadores hay, no de su identidad.
  const latest = useRef(providers);
  useLayoutEffect(() => {
    latest.current = providers;
  });
  const ids = providers.map((provider) => provider.id).join('|');

  useEffect(() => {
    if (!term) return undefined;
    const controller = new AbortController();
    const publish = (id: string, next: ProviderState) => {
      if (controller.signal.aborted) return;
      setState((current) => ({
        term,
        byProvider: { ...(current.term === term ? current.byProvider : {}), [id]: next },
      }));
    };
    const timer = setTimeout(() => {
      for (const provider of latest.current) {
        void (async () => {
          try {
            const results = await provider.search(term, { signal: controller.signal });
            publish(provider.id, { status: 'done', results });
          } catch {
            publish(provider.id, { status: 'error', results: [] });
          }
        })();
      }
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term, ids]);

  return term
    ? providers.map((provider) => ({
        provider,
        ...((state.term === term ? state.byProvider[provider.id] : undefined) ?? LOADING),
      }))
    : [];
}
