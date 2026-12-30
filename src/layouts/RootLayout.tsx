import { Outlet } from 'react-router';
import { Toaster, useTheme } from '@konnectere/ui';

/** Raíz de todas las rutas (públicas y privadas): contenedor + toasts. */
export function RootLayout() {
  // Sin el modo explícito, sonner pinta los avisos claros también en modo oscuro.
  const { resolvedMode } = useTheme();
  return (
    <>
      <Outlet />
      <Toaster theme={resolvedMode} />
    </>
  );
}
