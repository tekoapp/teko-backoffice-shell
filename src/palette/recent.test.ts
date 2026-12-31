/**
 * Suite: recientes del buscador
 * Tipo: unitaria   Prioridad: P2
 * Precondiciones: `localStorage` de jsdom.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { addRecent, MAX_RECENT, readRecent, recentKey } from './recent';

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('recientes', () => {
  it('guarda lo último primero, sin repetir y con tope', () => {
    for (let index = 0; index < MAX_RECENT + 2; index += 1) addRecent('u1', `screen:${index}`);
    addRecent('u1', 'screen:5');

    const recent = readRecent('u1');

    expect(recent).toHaveLength(MAX_RECENT);
    expect(recent[0]).toBe('screen:5');
    expect(recent.filter((item) => item === 'screen:5')).toHaveLength(1);
  });

  it('son de cada usuario', () => {
    addRecent('u1', 'screen:a');

    expect(readRecent('u2')).toEqual([]);
  });

  it('tolera datos corruptos y la falta de almacenamiento', () => {
    localStorage.setItem(recentKey('u1'), '{');
    expect(readRecent('u1')).toEqual([]);
    localStorage.setItem(recentKey('u1'), '{"a":1}');
    expect(readRecent('u1')).toEqual([]);

    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('sin cuota');
    });
    expect(() => addRecent('u1', 'screen:a')).not.toThrow();
  });
});
