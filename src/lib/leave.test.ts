import { afterEach, describe, expect, it, vi } from 'vitest';
import { isLeaving, leaveTo, stay } from './leave';

const assign = vi.hoisted(() => vi.fn());
vi.mock('./navigate', () => ({ assignLocation: assign }));

describe('salida de la aplicación', () => {
  afterEach(() => stay());

  it('navega y recuerda que se está saliendo', () => {
    leaveTo('https://idp.test/logout');

    expect(assign).toHaveBeenCalledWith('https://idp.test/logout');
    expect(isLeaving()).toBe(true);
  });

  it('al volver desde la caché del navegador deja de estar saliendo', () => {
    leaveTo('https://idp.test/logout');

    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));

    expect(isLeaving()).toBe(false);
  });
});
