/** Navegación del documento completo (sale de la SPA). Aislada para poder sustituirla en los tests. */
export function assignLocation(url: string): void {
  window.location.assign(url);
}
