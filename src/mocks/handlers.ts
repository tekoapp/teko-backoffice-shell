import { http, HttpResponse, type HttpHandler } from 'msw';
import type { Session } from '@konnectere/contracts';

const AUTH = '/api/auth/v1';
const STORAGE_KEY = 'knx:mock:session';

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
  ];
}
