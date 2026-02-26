import type { ClassStatus } from './types.js';

export interface ClassSearchConfig {
  /** Club ID to search in */
  clubId: number;
  /** Part of class name that must match (case-insensitive) */
  nameContains: string;
  /** Minimum hour (0-23) for class start time */
  minHour: number;
  /** Maximum hour (0-23) for class start time */
  maxHour: number;
  /** Only include classes with these statuses */
  allowedStatuses: ClassStatus[];
  /** Minimum available spots */
  minAvailableSpots?: number;
}

export interface AuthConfig {
  /** Use email/password authentication */
  credentials?: {
    email: string;
    password: string;
  };
  /** Use pre-generated token authentication (bypasses bot protection) */
  token?: {
    bearer: string;
    cookie?: string;
  };
}

export interface ZdrofitConfig {
  baseUrl: string;
  auth: AuthConfig;
  classSearch: ClassSearchConfig;
  /** If true, find classes but don't actually book them */
  dryRun: boolean;
}

export function loadConfig(): ZdrofitConfig {
  const email = process.env.ZDROFIT_EMAIL;
  const password = process.env.ZDROFIT_PASSWORD;
  const bearerToken = process.env.ZDROFIT_BEARER_TOKEN;
  const cookieToken = process.env.ZDROFIT_COOKIE_TOKEN;
  const clubId = process.env.ZDROFIT_CLUB_ID;
  const dryRun = process.env.ZDROFIT_DRY_RUN === 'true';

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
      'Missing authentication. Provide either ZDROFIT_BEARER_TOKEN or ZDROFIT_EMAIL + ZDROFIT_PASSWORD'
    );
  }

  return {
    baseUrl: 'https://zdrofit.perfectgym.pl/ClientPortal2',
    auth,
    dryRun,
    classSearch: {
      clubId: clubId ? parseInt(clubId, 10) : 141,
      nameContains: process.env.ZDROFIT_CLASS_NAME || 'Reformer',
      minHour: parseInt(process.env.ZDROFIT_MIN_HOUR || '7', 10),
      maxHour: parseInt(process.env.ZDROFIT_MAX_HOUR || '20', 10),
      allowedStatuses: ['Bookable', 'Awaitable'],
      minAvailableSpots: 1,
    },
  };
}
