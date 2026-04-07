import * as Sentry from '@sentry/node';
import pkg from '../../package.json' with { type: 'json' };

const DSN = 'https://149a7f16e0c13adfdbb3416899bb52e8@o4511056994893824.ingest.de.sentry.io/4511180384370768';

export function isCompiledBinary(): boolean {
  return !process.execPath.includes('node') && !process.execPath.includes('tsx') && !process.execPath.includes('bun');
}

export function initSentry(): void {
  Sentry.init({
    dsn: DSN,
    release: `zdrofit-autosignup@${pkg.version}`,
    environment: isCompiledBinary() ? 'production' : 'development',
    sendDefaultPii: true,
  });
}

export function setSentryUser(email: string): void {
  Sentry.setUser({ email });
}

export async function flushSentry(): Promise<void> {
  await Sentry.flush(5000);
}

export { Sentry };
