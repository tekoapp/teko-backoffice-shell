import { assignLocation } from './navigate';

let leaving = false;

/**
 * Sale de la aplicación y lo recuerda: mientras el navegador carga la otra página, nadie más debe navegar (el login
 * automático pisaría, por ejemplo, el logout en guardian).
 */
export function leaveTo(url: string): void {
  leaving = true;
  assignLocation(url);
}

export function isLeaving(): boolean {
  return leaving;
}

export function stay(): void {
  leaving = false;
}

// Volver con "atrás" puede restaurar la página desde la caché con el estado anterior.
window.addEventListener('pageshow', (event) => {
  if (event.persisted) stay();
});
