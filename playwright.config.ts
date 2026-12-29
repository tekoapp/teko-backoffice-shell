import { e2ePorts, konnectereConfig } from '@konnectere/e2e-kit';

const real = process.env.E2E_REAL === 'true';
// Convenciones del kit: testDir `e2e`, Chromium, locale es-ES, trace/screenshot/video al fallar; los specs `@real` solo
// corren con E2E_REAL=true. Puertos: preview 5300 y remote 5301 (E2E_PORT / E2E_REMOTE_PORT los pisan). Real: 5173, que
// es el origen registrado como redirect en guardian.
const port = real ? 5173 : 5300;
const { remotePort } = e2ePorts({ port, remotePort: 5301 });

// auth-bff real (repo hermano), compilado y con el .env que deja `pnpm e2e:stack`.
const authBff = {
  command: 'node --env-file=.env dist/main.js',
  cwd: process.env.E2E_AUTH_BFF_DIR ?? '../teko-backoffice-auth-bff',
  url: 'http://localhost:3201/api/auth/v1/health',
  reuseExistingServer: !process.env.CI,
  timeout: 180_000,
};

// core-bff real (repo hermano), compilado y con su .env apuntando al core e2e (:3100).
const coreBff = {
  command: 'node --env-file=.env dist/main.js',
  cwd: process.env.E2E_CORE_BFF_DIR ?? '../teko-backoffice-core-bff',
  url: 'http://localhost:3205/api/core/v1/health',
  reuseExistingServer: !process.env.CI,
  timeout: 180_000,
};

export default konnectereConfig({
  port,
  // Build con MSW embebido (VITE_MOCKS) servido con preview: más estable que el dev server en frío.
  webServer: (ports) =>
    `pnpm exec vite build --outDir dist-e2e && node e2e/prepare-dist.mjs && pnpm exec vite preview --outDir dist-e2e --port ${ports.port} --strictPort`,
  webServerEnv: {
    VITE_MOCKS: real ? 'false' : 'true',
    E2E_REMOTE_PORT: String(remotePort),
  },
  // Remote de prueba de Module Federation (fixture e2e/remote-fixture) para `e2e/federation.spec.ts`.
  extraWebServers: real
    ? [authBff, coreBff]
    : [
        {
          command: `pnpm exec vite build --config e2e/remote-fixture/vite.config.ts && pnpm exec vite preview --config e2e/remote-fixture/vite.config.ts --port ${remotePort} --strictPort`,
          url: `http://localhost:${remotePort}/remoteEntry.js`,
          reuseExistingServer: !process.env.CI,
          timeout: 120_000,
        },
      ],
});
