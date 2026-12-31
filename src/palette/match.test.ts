/**
 * Suite: comparación de lo escrito con las entradas del buscador
 * Tipo: unitaria   Prioridad: P1
 * Precondiciones: ninguna.
 */
import { describe, expect, it } from 'vitest';
import { filterEntries, normalize, scoreEntry } from './match';

const entries = [
  { label: 'Categorías de servicio' },
  { label: 'Servicios' },
  { label: 'Operación', keywords: ['panel', 'métricas'] },
  { label: 'Finanzas' },
];
const labels = (query: string) => filterEntries(entries, query).map((entry) => entry.label);

describe('buscador: comparación', () => {
  it('ignora mayúsculas y acentos', () => {
    expect(normalize('  CategorÍAS Ñandutí ')).toBe('categorias nanduti');
    expect(labels('OPERACION')).toEqual(['Operación']);
    expect(labels('categorias')).toEqual(['Categorías de servicio']);
  });

  it('«servicio» encuentra Servicios y Categorías de servicio, primero la que empieza así', () => {
    expect(labels('servicio')).toEqual(['Servicios', 'Categorías de servicio']);
  });

  it('busca en los sinónimos y exige todas las palabras', () => {
    expect(labels('metricas')).toEqual(['Operación']);
    expect(labels('categ servi')).toEqual(['Categorías de servicio']);
    expect(labels('servicio finanzas')).toEqual([]);
  });

  it('sin consulta devuelve todo en su orden', () => {
    expect(labels('   ')).toEqual(entries.map((entry) => entry.label));
  });

  it('puntúa: inicio, inicio de palabra, interior y sinónimo', () => {
    const entry = { label: 'Lista de cambios', keywords: ['historial'] };

    expect(
      ['lista', 'camb', 'ambio', 'histo', 'zzz'].map((query) => scoreEntry(entry, query)),
    ).toEqual([0, 1, 2, 3, undefined]);
  });
});
