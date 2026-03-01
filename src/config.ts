import type { ClassStatus } from './types.js';

export interface ClassSearchConfig {
  clubId: number;
  nameContains: string;
  minHour: number;
  maxHour: number;
  allowedStatuses: ClassStatus[];
  minAvailableSpots?: number;
}

export interface AuthConfig {
  credentials?: {
    email: string;
    password: string;
  };
  token?: {
    bearer: string;
    cookie?: string;
  };
}

export interface ZdrofitConfig {
  baseUrl: string;
  auth: AuthConfig;
  classSearch: ClassSearchConfig;
  dryRun: boolean;
}

function parseArgs(): Record<string, string> {
  const args = process.argv.slice(2);
  const result: Record<string, string> = {};
  const positional: string[] = [];

  for (const arg of args) {
    if (arg.startsWith('--')) {
      const [key, ...rest] = arg.slice(2).split('=');
      result[key] = rest.join('=') || 'true';
    } else {
      positional.push(arg);
    }
  }

  if (positional[0]) result['email'] = positional[0];
  if (positional[1]) result['password'] = positional[1];

  return result;
}

export function loadConfig(): ZdrofitConfig {
  const args = parseArgs();

  const email = args['email'] || process.env.ZDROFIT_EMAIL;
  const password = args['password'] || process.env.ZDROFIT_PASSWORD;
  const bearerToken = args['token'] || process.env.ZDROFIT_BEARER_TOKEN;
  const cookieToken = args['cookie'] || process.env.ZDROFIT_COOKIE_TOKEN;
  const clubId = args['club'] || process.env.ZDROFIT_CLUB_ID;
  const className = args['class'] || process.env.ZDROFIT_CLASS_NAME || 'Reformer';
  const minHour = args['min-hour'] || process.env.ZDROFIT_MIN_HOUR || '7';
  const maxHour = args['max-hour'] || process.env.ZDROFIT_MAX_HOUR || '20';
  const dryRun = (args['dry-run'] || process.env.ZDROFIT_DRY_RUN) === 'true';

  const auth: AuthConfig = {};

  if (bearerToken) {
    auth.token = {
      bearer: bearerToken,
      cookie: cookieToken,
    };
  } else if (email && password) {
    auth.credentials = { email, password };
  } else {
    throw new Error(
      'Usage: npm run book:poll <email> <password> [--club=ID] [--class=NAME] [--min-hour=N] [--max-hour=N] [--dry-run]\n' +
      'Or set ZDROFIT_EMAIL + ZDROFIT_PASSWORD env vars'
    );
  }

  return {
    baseUrl: 'https://zdrofit.perfectgym.pl/ClientPortal2',
    auth,
    dryRun,
    classSearch: {
      clubId: clubId ? parseInt(clubId, 10) : 141,
      nameContains: className,
      minHour: parseInt(minHour, 10),
      maxHour: parseInt(maxHour, 10),
      allowedStatuses: ['Bookable', 'Awaitable'],
      minAvailableSpots: 1,
    },
  };
}
