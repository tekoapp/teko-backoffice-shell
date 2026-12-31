import { z } from 'zod';
import type { KonnectereModule, Permission } from '@konnectere/contracts';

/**
 * Aporte opcional de un MFE al buscador global: el campo `palette` de su manifest. Es una extensión compatible del
 * contrato (`@konnectere/contracts` no lo declara y su validación no lo toca): un módulo sin `palette` sigue igual.
 */
export interface PaletteContribution {
  /** Sinónimos por `id` de entrada de navegación. */
  keywords?: Readonly<Record<string, readonly string[]>> | undefined;
  actions?: readonly PaletteAction[] | undefined;
  searchProviders?: readonly PaletteSearchProvider[] | undefined;
}

export interface PaletteAction {
  id: string;
  /** Texto por defecto; `labelKey` (clave del catálogo del módulo) lo traduce. */
  label: string;
  labelKey?: string | undefined;
  path: string;
  permission?: Permission | Permission[] | undefined;
  icon?: string | undefined;
  keywords?: readonly string[] | undefined;
}

export interface PaletteResult {
  id: string;
  title: string;
  subtitle?: string | undefined;
  /** Pantalla de detalle, si existe. */
  path?: string | undefined;
  /** Sin `path`, al elegir el resultado se copia este texto. */
  copyText?: string | undefined;
}

export interface PaletteSearchProvider {
  id: string;
  label: string;
  labelKey?: string | undefined;
  permission?: Permission | Permission[] | undefined;
  search(query: string, options: { signal: AbortSignal }): Promise<PaletteResult[]>;
}

const permission = z
  .custom<Permission | Permission[]>(
    (value) => typeof value === 'string' || Array.isArray(value),
    'permiso inválido',
  )
  .optional();
const text = z.string().min(1);
/** Solo rutas internas: un módulo no puede sacar al usuario del backoffice desde el buscador. */
const internalPath = z.string().regex(/^\/(?![/\\])/, 'ruta interna inválida');

const contributionSchema = z.object({
  keywords: z.record(z.string(), z.array(z.string())).optional(),
  actions: z
    .array(
      z.object({
        id: text,
        label: text,
        labelKey: text.optional(),
        path: internalPath,
        permission,
        icon: text.optional(),
        keywords: z.array(z.string()).optional(),
      }),
    )
    .optional(),
  searchProviders: z
    .array(
      z.object({
        id: text,
        label: text,
        labelKey: text.optional(),
        permission,
        search: z.custom<PaletteSearchProvider['search']>(
          (value) => typeof value === 'function',
          'search debe ser una función',
        ),
      }),
    )
    .optional(),
});

/** Aporte validado del módulo. Uno mal formado se ignora (con aviso) sin afectar al resto del manifest. */
export function readContribution(module: KonnectereModule): PaletteContribution {
  const { palette } = module as KonnectereModule & { palette?: unknown };
  if (palette === undefined) return {};
  const result = contributionSchema.safeParse(palette);
  if (result.success) return result.data;
  console.warn(`[shell] «${module.id}»: aporte al buscador ignorado (forma inválida)`);
  return {};
}
