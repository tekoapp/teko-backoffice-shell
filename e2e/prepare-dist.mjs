// Genera en dist-e2e los registros de remotes (e2e/federation.spec.ts) y los JSON de marca y de overrides de textos
// (e2e/i18n-brand.spec.ts). Nunca van a public/: no se despliegan.
import { mkdirSync, writeFileSync } from 'node:fs';

const remotePort = process.env.E2E_REMOTE_PORT ?? '5301';
const dir = new URL('../dist-e2e/config/', import.meta.url);
mkdirSync(dir, { recursive: true });
const registries = {
  'remotes-up.json': [
    { id: 'fed-demo', url: `http://localhost:${remotePort}/remoteEntry.js`, enabled: true },
  ],
  'remotes-down.json': [
    { id: 'fed-demo', url: 'http://localhost:4199/remoteEntry.js', enabled: true },
  ],
  'remotes-invalid.json': [{ id: 'X', url: 'no-es-url', enabled: true }],
  'brand-acme.json': {
    id: 'acme',
    name: 'Acme',
    title: 'Acme Portal',
    logoUrl: '/favicon.ico',
    light: { primary: 'oklch(0.55 0.2 260)' },
    dark: { primary: 'oklch(0.7 0.15 260)' },
  },
  // `;` y `}` en un token de color: la validación estricta debe rechazarla.
  'brand-invalid.json': {
    id: 'evil',
    name: 'Evil',
    title: 'Evil Portal',
    light: { primary: 'red; } body { display: none' },
  },
  'i18n-overrides.json': {
    es: { finanzas: { 'nav.group': 'Reembolsos' }, shell: { 'nav.home': 'Portada' } },
    en: { finanzas: { 'nav.group': 'Refunds' } },
  },
};
for (const [file, body] of Object.entries(registries)) {
  writeFileSync(new URL(file, dir), JSON.stringify(body, null, 2));
}
