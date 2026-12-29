import { useEffect } from 'react';
import { Navigate, useSearchParams } from 'react-router';
import { ErrorState, Spinner } from '@konnectere/ui';
import { useSession } from '@/auth';
import { useShellT } from '@/i18n/use-shell-t';
import { isLeaving, leaveTo } from '@/lib/leave';

/** Único proveedor del backoffice (`AUTH_PROVIDERS` de auth-bff). */
const PROVIDER_ID = 'guardian';

/** Códigos que devuelve el callback de auth-bff en `?error=`. */
const ERROR_CODES = [
  'invalid_state',
  'access_denied',
  'forbidden',
  'rate_limited',
  'login_failed',
  'provider_unavailable',
] as const;

/** Solo rutas internas fuera de `/auth`: cualquier otra cosa vuelve al inicio. */
function internalPath(value: string | null): string | undefined {
  if (!value?.startsWith('/') || value.startsWith('//') || value.startsWith('/\\'))
    return undefined;
  return value.startsWith('/auth/') ? undefined : value;
}

/**
 * `/auth/login`: sin botón intermedio, manda directo a guardian. Con `?error=` se queda y muestra el motivo, para no
 * entrar en un ciclo de redirecciones.
 */
export function LoginPage() {
  const t = useShellT();
  const { client, status, refresh } = useSession();
  const [params] = useSearchParams();
  const returnTo = internalPath(params.get('returnTo'));
  const error = params.get('error');
  const loginUrl = client.loginUrl(PROVIDER_ID, returnTo);
  const redirecting = status === 'anonymous' && error === null;

  useEffect(() => {
    if (redirecting && !isLeaving()) leaveTo(loginUrl);
  }, [redirecting, loginUrl]);

  if (status === 'authenticated') return <Navigate to={returnTo ?? '/'} replace />;

  const code = ERROR_CODES.find((known) => known === error) ?? 'login_failed';
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6">
      <h1 className="text-xl font-semibold">{t('login.title')}</h1>
      {error !== null && (
        <ErrorState
          title={t('login.failed')}
          description={t(`login.error.${code}`)}
          retryLabel={t('common.retry')}
          onRetry={() => leaveTo(loginUrl)}
        />
      )}
      {error === null && status === 'error' && (
        <ErrorState
          title={t('login.failed')}
          description={t('login.error.session')}
          retryLabel={t('common.retry')}
          onRetry={() => void refresh()}
        />
      )}
      {error === null && status !== 'error' && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner />
          <p role="status">{t('login.redirecting')}</p>
        </div>
      )}
    </main>
  );
}
