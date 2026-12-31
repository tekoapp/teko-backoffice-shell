/**
 * Cliente mínimo del core (TekoApp-Backend e2e, :3100) para preparar datos y verificar resultados por fuera de la UI.
 * Lee las credenciales del cliente web y del admin sembrado del stack e2e; nunca del `.env` real.
 */
import { execFileSync } from 'node:child_process';
import { constants, publicEncrypt, randomBytes, randomInt } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';

const ORIGIN = 'http://localhost:3100';
// Ajustables para correr el cruzado contra un stack del core aislado (otros puertos y contenedores).
const MAILHOG = process.env.E2E_MAILHOG_URL ?? 'http://localhost:58025';
const PG_CONTAINER = process.env.E2E_PG_CONTAINER ?? 'tekoapp-e2e-postgres';
const PREFIX = `${ORIGIN}/tekoapp-backend/api/v1`;
// Credenciales de los datos sembrados del core e2e local (ya públicas en su seed); no sirven fuera de ese stack.
const PASSWORD = 'E2e-Passw0rd!';
// eslint-disable-next-line sonarjs/no-hardcoded-passwords
const ADMIN = { email: 'admin@tekoapp.com.py', password: 'Tekoapp123!' };

const backendDir = () =>
  resolve(process.env.E2E_BACKEND_DIR ?? resolve(process.cwd(), '../../TekoApp-Backend'));

function webBasic(): string {
  const env = parseEnv(readFileSync(resolve(backendDir(), '.env.e2e'), 'utf8'));
  const credentials = `tekoapp-web:${env.WEB_CLIENT_SECRET}`;
  return `Basic ${Buffer.from(credentials).toString('base64')}`;
}

interface CallOptions {
  method?: string;
  token?: string;
  basic?: boolean;
  body?: unknown;
}

export interface CoreResponse<T> {
  status: number;
  data: T;
}

/** Llamada al core: devuelve el status y el `data` del sobre. */
export async function core<T = Record<string, unknown>>(
  path: string,
  { method = 'GET', token, basic, body }: CallOptions = {},
): Promise<CoreResponse<T>> {
  const headers: Record<string, string> = {};
  if (token) headers.authorization = `Bearer ${token}`;
  if (basic) headers.authorization = webBasic();
  if (body !== undefined) headers['content-type'] = 'application/json';
  const res = await fetch(`${PREFIX}${path}`, {
    method,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const json = (await res.json().catch(() => ({}))) as { data?: unknown };
  return { status: res.status, data: (json.data ?? json) as T };
}

/** Igual que `core`, pero falla si el status no es 2xx. */
async function ok<T = Record<string, unknown>>(
  path: string,
  options: CallOptions = {},
): Promise<T> {
  const res = await core<T>(path, options);
  if (res.status >= 300) {
    throw new Error(
      `${options.method ?? 'GET'} ${path} -> ${res.status} ${JSON.stringify(res.data)}`,
    );
  }
  return res.data;
}

async function encrypt(plain: string): Promise<string> {
  const { publicKeyPem } = await ok<{ publicKeyPem: string }>('/auth/public-key', { basic: true });
  return publicEncrypt(
    { key: publicKeyPem, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' },
    Buffer.from(plain),
  ).toString('base64');
}

async function login(email: string, password: string): Promise<string> {
  const { nonce } = await ok<{ nonce: string }>('/auth/nonce', { method: 'POST', basic: true });
  const encryptedPassword = await encrypt(JSON.stringify({ password, nonce }));
  const { accessToken } = await ok<{ accessToken: string }>('/auth/login', {
    method: 'POST',
    basic: true,
    body: { email, encryptedPassword },
  });
  return accessToken;
}

export const adminToken = () => login(ADMIN.email, ADMIN.password);

interface User {
  token: string;
  firstName: string;
}

/**
 * Verifica el correo como lo haría el usuario: toma el token del enlace que llegó a MailHog y lo confirma en el core.
 * El correo sale después de responder el onboarding, así que reintenta.
 */
async function verifyEmail(email: string): Promise<void> {
  const url = `${MAILHOG}/api/v2/search?kind=to&query=${encodeURIComponent(email)}`;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const { items } = (await (await fetch(url)).json()) as {
      items: { Content: { Body: string } }[];
    };
    for (const item of items) {
      // El cuerpo viaja en quoted-printable.
      const body = item.Content.Body.replace(/=\r?\n/g, '').replace(/=([0-9A-F]{2})/g, (_, hex) =>
        String.fromCharCode(Number.parseInt(hex as string, 16)),
      );
      const token = /verify-email\/confirm\?token=([\w.-]+)/.exec(body)?.[1];
      if (token) {
        await ok('/auth/email/verify', { method: 'POST', basic: true, body: { token } });
        return;
      }
    }
    await new Promise((done) => setTimeout(done, 200));
  }
  throw new Error(`no llegó el correo de verificación de ${email}`);
}

async function registerUser(prefix: string, firstName: string): Promise<User> {
  const email = `${prefix}_${randomBytes(4).toString('hex')}@e2e.tekoapp.local`;
  await ok('/onboarding', {
    method: 'POST',
    basic: true,
    body: {
      firstName,
      lastName: 'Prueba',
      email,
      phoneNumber: `09${randomInt(10_000_000, 99_999_999)}`,
      password: await encrypt(PASSWORD),
      confirmPassword: await encrypt(PASSWORD),
      acceptTerms: true,
    },
  });
  await verifyEmail(email);
  const token = await login(email, PASSWORD);
  const pending = await ok<{ documentType: string; referenceId: string }[]>(
    '/legal/consents/pending',
    { token },
  );
  const disclaimer = pending.find((v) => v.documentType === 'USER_CONTENT_LIABILITY_DISCLAIMER');
  if (disclaimer) {
    await ok(`/legal/consents/${disclaimer.referenceId}/accept`, { method: 'POST', token });
  }
  return { token, firstName };
}

export interface PendingRefund {
  referenceId: string;
  clientName: string;
  paymentReferenceId: string;
}

/** Profesional aprobado + un cliente por solicitud, con pago real (pasarela fake) y reembolso pedido. */
export async function createPendingRefunds(count: number): Promise<PendingRefund[]> {
  const admin = await adminToken();
  const { id: categoryId } = await ok<{ id: number }>('/categories/slug/plomeria');
  const types = await ok<{ id: number }[] | { data: { id: number }[] }>('/service-types');
  const [serviceType] = Array.isArray(types) ? types : types.data;
  if (!serviceType) throw new Error('el core no tiene tipos de servicio sembrados');
  const serviceTypeId = serviceType.id;

  const pro = await registerUser('pro', 'Profesional');
  const profile = await ok<{ id: number; referenceId: string }>('/professionals', {
    method: 'POST',
    token: pro.token,
    body: { categoryId, description: 'Profesional del e2e cruzado', hourlyRate: 40_000 },
  });
  await ok(`/admin/professionals/${profile.id}/verify`, {
    method: 'POST',
    token: admin,
    body: { isVerified: true },
  });

  const refunds: PendingRefund[] = [];
  for (let i = 0; i < count; i += 1) {
    const client = await registerUser('cross', `Cliente${randomBytes(3).toString('hex')}`);
    const service = await ok<{ referenceId: string }>('/services', {
      method: 'POST',
      token: client.token,
      body: {
        title: 'Servicio del e2e cruzado',
        description: 'Pérdida en la cañería de la cocina',
        categoryId,
        serviceTypeId,
        latitude: -25.2637,
        longitude: -57.5759,
        address: 'Av. España 1234, Asunción',
        estimatedHours: 2,
        fixedPrice: 100_000,
      },
    });
    for (const action of ['accept', 'start', 'complete']) {
      await ok(`/services/${service.referenceId}/${action}`, { method: 'POST', token: pro.token });
    }
    const payment = await ok<{ referenceId: string }>('/payments', {
      method: 'POST',
      token: client.token,
      body: {
        serviceId: service.referenceId,
        professionalId: profile.referenceId,
        amount: 100_000,
        currencyCode: 'PYG',
        paymentMethod: 'CASH',
        paymentProvider: 'CASH',
      },
    });
    const session = await ok<{ sessionId: string; integrityToken: string }>(
      `/payments/${payment.referenceId}/checkout-session`,
      { method: 'POST', token: client.token },
    );
    await ok(`/payment-gateway/fake/sessions/${session.sessionId}/decision`, {
      method: 'POST',
      body: { token: session.integrityToken, decision: 'APPROVED' },
    });
    const request = await ok<{ referenceId: string }>(
      `/payments/${payment.referenceId}/refund-requests`,
      {
        method: 'POST',
        token: client.token,
        body: { reason: 'El profesional no terminó el trabajo acordado' },
      },
    );
    refunds.push({
      referenceId: request.referenceId,
      clientName: client.firstName,
      paymentReferenceId: payment.referenceId,
    });
  }
  return refunds;
}

/** Consulta sobre la base del stack e2e (contenedor local), para lo que la API no expone. */
export function sql(query: string): string {
  // Herramienta local de pruebas: docker se toma del PATH de quien corre el e2e.
  return execFileSync(
    // eslint-disable-next-line sonarjs/no-os-command-from-path
    'docker',
    ['exec', PG_CONTAINER, 'psql', '-U', 'postgres', '-d', 'tekoapp_e2e', '-tAc', query],
    { encoding: 'utf8' },
  ).trim();
}

/** Borra las sesiones del BFF (Redis del backoffice): equivale a que venzan. */
export function expireBffSessions(): void {
  // Herramienta local de pruebas: docker se toma del PATH de quien corre el e2e.
  // eslint-disable-next-line sonarjs/no-os-command-from-path
  execFileSync('docker', ['exec', 'tkb-e2e-redis-1', 'redis-cli', 'flushall']);
}

function redis(args: string[], input?: string): string {
  // Herramienta local de pruebas: docker se toma del PATH de quien corre el e2e.
  // eslint-disable-next-line sonarjs/no-os-command-from-path
  return execFileSync('docker', ['exec', '-i', 'tkb-e2e-redis-1', 'redis-cli', ...args], {
    encoding: 'utf8',
    ...(input === undefined ? {} : { input }),
  }).trim();
}

/** Vencimiento (epoch ms) del access token guardado en la única sesión del BFF. */
export function sessionTokenExpiry(): number {
  const session = JSON.parse(redis(['get', sessionKey()])) as {
    tokens: { accessTokenExpiresAt: number };
  };
  return session.tokens.accessTokenExpiresAt;
}

/** Da por vencido el access token de la sesión, sin tocar la sesión ni su refresh token. */
export function expireSessionToken(): void {
  const key = sessionKey();
  const session = JSON.parse(redis(['get', key])) as {
    tokens: { accessTokenExpiresAt: number };
  };
  session.tokens.accessTokenExpiresAt = 0;
  redis(['-x', 'psetex', key, redis(['pttl', key])], JSON.stringify(session));
}

function sessionKey(): string {
  const [key, ...others] = redis(['keys', 'knx:sess:*']).split('\n').filter(Boolean);
  if (!key || others.length > 0) throw new Error('se esperaba una sola sesión del BFF');
  return key;
}
