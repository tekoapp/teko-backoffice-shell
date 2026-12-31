export const MAX_RECENT = 8;

/** Los recientes son de cada usuario: en un navegador compartido no se ven los de otro. */
export const recentKey = (userId: string): string => `knx:palette:recent:${userId}`;

/** Claves de las entradas usadas, la más nueva primero. Solo pantallas y acciones: nunca datos de personas. */
export function readRecent(userId: string): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(recentKey(userId)) ?? '[]');
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string').slice(0, MAX_RECENT)
      : [];
  } catch {
    return [];
  }
}

export function addRecent(userId: string, entry: string): void {
  const next = [entry, ...readRecent(userId).filter((item) => item !== entry)];
  try {
    localStorage.setItem(recentKey(userId), JSON.stringify(next.slice(0, MAX_RECENT)));
  } catch {
    // Sin almacenamiento (modo privado o cuota llena) no hay recientes.
  }
}
