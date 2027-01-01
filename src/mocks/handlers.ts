import { http, HttpResponse, type HttpHandler } from 'msw';
import type { Session } from '@konnectere/contracts';

const AUTH = '/api/auth/v1';
const STORAGE_KEY = 'knx:mock:session';

/** Cuentas ficticias para la búsqueda global en modo simulado. */
const DEMO_USERS = [
  ['u-ana', 'Ana', 'Benítez', 'ana.benitez@example.com', 'ACTIVE'],
  ['u-andres', 'Andrés', 'Giménez', 'andres.gimenez@example.com', 'ACTIVE'],
  ['u-mariana', 'Mariana', 'López', 'mariana.lopez@example.com', 'INACTIVE'],
].map(([referenceId, firstName, lastName, email, status]) => ({
  referenceId,
  firstName,
  lastName,
  email,
  status,
}));

/** Profesionales ficticios para la búsqueda global en modo simulado. */
const DEMO_PROFESSIONALS = [
  ['p-carlos', 'Carlos', 'Duarte', 'carlos.duarte@example.com', 'APPROVED', 'Plomería'],
  ['p-juana', 'Juana', 'Ortiz', 'juana.ortiz@example.com', 'SUSPENDED', 'Electricidad'],
].map(([referenceId, firstName, lastName, email, status, categoryName]) => ({
  referenceId,
  firstName,
  lastName,
  email,
  status,
  categoryName,
}));

export const DEMO_SESSION: Session = {
  userId: 'u-demo',
  provider: 'guardian',
  authMethod: 'oidc',
  username: 'demo',
  email: 'demo@example.com',
  displayName: 'Usuario Demo',
  roles: ['admin'],
  permissions: ['platform:admin'],
  expiresAt: Date.now() + 8 * 3_600_000,
};

export interface MockState {
  session: Session | null;
}

function storage(): Storage | undefined {
  try {
    return globalThis.sessionStorage;
  } catch {
    return undefined;
  }
}

/** La sesión sobrevive a una recarga, como en un backend real (y la siembran los e2e). */
export function createMockState(overrides: Partial<MockState> = {}): MockState {
  const stored = storage()?.getItem(STORAGE_KEY);
  return { session: stored ? (JSON.parse(stored) as Session) : null, ...overrides };
}

const unauthorized = () =>
  HttpResponse.json(
    { type: 'about:blank', title: 'No autenticado', status: 401 },
    { status: 401, headers: { 'Content-Type': 'application/problem+json' } },
  );

export function createHandlers(state: MockState = createMockState()): HttpHandler[] {
  return [
    http.get(`${AUTH}/providers`, () =>
      HttpResponse.json({
        providers: [
          {
            id: 'guardian',
            type: 'oidc',
            displayName: 'guardian',
            icon: 'shield',
            flow: 'redirect',
          },
        ],
      }),
    ),
    http.get(`${AUTH}/session`, () =>
      state.session ? HttpResponse.json(state.session) : unauthorized(),
    ),
    http.post(`${AUTH}/logout`, () => {
      state.session = null;
      storage()?.removeItem(STORAGE_KEY);
      return HttpResponse.json({ endSessionUrl: null });
    }),
    http.get('/api/operations/v1/users', ({ request }) => {
      const term = (new URL(request.url).searchParams.get('search') ?? '').toLowerCase();
      const data = DEMO_USERS.filter((user) =>
        `${user.firstName} ${user.lastName} ${user.email}`.toLowerCase().includes(term),
      );
      return HttpResponse.json({ data });
    }),
    http.post(
      '/api/operations/v1/users/:referenceId/mfa/reset',
      () => new HttpResponse(null, { status: 204 }),
    ),
    http.get('/api/operations/v1/professionals', ({ request }) => {
      const term = (new URL(request.url).searchParams.get('search') ?? '').toLowerCase();
      const data = DEMO_PROFESSIONALS.filter((professional) =>
        `${professional.firstName} ${professional.lastName} ${professional.email}`
          .toLowerCase()
          .includes(term),
      );
      return HttpResponse.json({ data });
    }),
  ];
}
