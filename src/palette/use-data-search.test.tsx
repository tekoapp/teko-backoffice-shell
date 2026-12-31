/**
 * Suite: consulta de datos del buscador (espera, cancelación y estados)
 * Tipo: unitaria   Prioridad: P1
 * Precondiciones: temporizadores simulados; buscadores falsos.
 */
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PaletteSearchProvider } from './contribution';
import { SEARCH_DEBOUNCE_MS, useDataSearch } from './use-data-search';

const result = (id: string) => ({ id, title: id });
const wait = () => act(() => vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS));

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function setup(search: PaletteSearchProvider['search']) {
  const providers = [{ id: 'p', label: 'Personas', search }];
  return renderHook(({ query }) => useDataSearch(providers, query), {
    initialProps: { query: '' },
  });
}

describe('búsqueda de datos', () => {
  it('no consulta con menos de dos letras', async () => {
    const search = vi.fn(async () => []);
    const hook = setup(search);

    hook.rerender({ query: ' a ' });
    await wait();

    expect(search).not.toHaveBeenCalled();
    expect(hook.result.current).toEqual([]);
  });

  it('al cerrar (desmontar) cancela lo pendiente', async () => {
    const search = vi.fn(async () => []);
    const hook = setup(search);

    hook.rerender({ query: 'ana' });
    hook.unmount();
    await wait();

    expect(search).not.toHaveBeenCalled();
  });

  it('espera a que se deje de escribir y consulta una sola vez', async () => {
    const search = vi.fn(async () => [result('ana')]);
    const hook = setup(search);

    hook.rerender({ query: 'an' });
    hook.rerender({ query: 'ana' });
    expect(hook.result.current[0]).toMatchObject({ status: 'loading', results: [] });
    await wait();

    expect(search).toHaveBeenCalledExactlyOnceWith('ana', { signal: expect.any(AbortSignal) });
    expect(hook.result.current[0]).toMatchObject({ status: 'done', results: [result('ana')] });
  });

  it('cancela la consulta anterior y descarta su respuesta tardía', async () => {
    const pending: { term: string; signal: AbortSignal; resolve: (value: []) => void }[] = [];
    const hook = setup(
      (term, { signal }) =>
        new Promise((resolve) => pending.push({ term, signal, resolve: resolve as never })),
    );

    hook.rerender({ query: 'ana' });
    await wait();
    hook.rerender({ query: 'bea' });
    await wait();
    expect(pending.map((item) => item.signal.aborted)).toEqual([true, false]);

    await act(async () => pending[0]?.resolve([result('ana')] as never));
    expect(hook.result.current[0]).toMatchObject({ status: 'loading' });
    await act(async () => pending[1]?.resolve([result('bea')] as never));
    expect(hook.result.current[0]).toMatchObject({ status: 'done', results: [result('bea')] });
  });

  it('informa el error del buscador', async () => {
    const hook = setup(async () => {
      throw new Error('caído');
    });

    hook.rerender({ query: 'ana' });
    await wait();

    expect(hook.result.current[0]).toMatchObject({ status: 'error' });
  });
});
