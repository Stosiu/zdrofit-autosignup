import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ZdrofitApiClient, isTokenFresh } from './client.js';
import { BookingError } from './types.js';
import type { WeeklyClassesResponse } from './types.js';

function makeJwt(exp: number): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({ exp })).toString('base64url');
  return `${header}.${payload}.fake-signature`;
}

function mockFetchResponse(overrides: {
  ok?: boolean;
  status?: number;
  statusText?: string;
  body?: unknown;
  headers?: Headers;
}): Response {
  return {
    ok: overrides.ok ?? true,
    status: overrides.status ?? 200,
    statusText: overrides.statusText ?? 'OK',
    json: () => Promise.resolve(overrides.body ?? {}),
    text: () => Promise.resolve(JSON.stringify(overrides.body ?? {})),
    headers: overrides.headers ?? new Headers(),
  } as unknown as Response;
}

describe('ZdrofitApiClient auth', () => {
  let client: ZdrofitApiClient;

  beforeEach(() => {
    client = new ZdrofitApiClient('https://example.com');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('starts unauthenticated', () => {
    expect(client.isAuthenticated()).toBe(false);
  });

  it('sets bearer token via setTokens', () => {
    client.setTokens('bearer-token');
    expect(client.isAuthenticated()).toBe(true);
  });

  it('sets bearer and cookie via setTokens', () => {
    client.setTokens('bearer-token', 'cookie-token');
    expect(client.isAuthenticated()).toBe(true);
  });

  it('authenticates with token config', async () => {
    const result = await client.authenticate({
      token: { bearer: 'test-bearer', cookie: 'test-cookie' },
    });
    expect(result).toBeNull();
    expect(client.isAuthenticated()).toBe(true);
  });

  it('authenticates with credentials', async () => {
    const loginResponse = {
      User: { Member: { Id: 1, FirstName: 'Test', LastName: 'User', Email: 'test@test.com', UserNumber: '1', HomeClubId: 141, DefaultClubId: 141 }, Roles: [] },
      State: 'Authenticated',
    };
    const headers = new Headers();
    headers.set('jwt-token', 'new-jwt-token');

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      mockFetchResponse({ body: loginResponse, headers }),
    );

    const result = await client.authenticate({
      credentials: { email: 'test@test.com', password: 'pass' },
    });

    expect(result).toEqual(loginResponse);
    expect(client.isAuthenticated()).toBe(true);
  });

  it('throws when no auth method provided', async () => {
    await expect(client.authenticate({})).rejects.toThrow('No authentication method provided');
  });
});

describe('ZdrofitApiClient login', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sends correct payload and extracts jwt-token header', async () => {
    const client = new ZdrofitApiClient('https://example.com');
    const headers = new Headers();
    headers.set('jwt-token', 'extracted-token');

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      mockFetchResponse({
        body: { User: { Member: null, Roles: [] }, State: 'Ok' },
        headers,
      }),
    );

    await client.login('user@test.com', 'secret');

    expect(fetch).toHaveBeenCalledWith(
      'https://example.com/Auth/Login',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ RememberMe: true, Login: 'user@test.com', Password: 'secret' }),
      }),
    );
    expect(client.isAuthenticated()).toBe(true);
  });

  it('handles login without jwt-token header', async () => {
    const client = new ZdrofitApiClient('https://example.com');

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      mockFetchResponse({
        body: { User: { Member: null, Roles: [] }, State: 'Ok' },
      }),
    );

    await client.login('user@test.com', 'secret');
    expect(client.isAuthenticated()).toBe(false);
  });

  it('throws on failed login', async () => {
    const client = new ZdrofitApiClient('https://example.com');

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      mockFetchResponse({ ok: false, status: 401, statusText: 'Unauthorized' }),
    );

    await expect(client.login('bad@test.com', 'wrong')).rejects.toThrow('Login failed: 401 Unauthorized');
  });
});

describe('ZdrofitApiClient getAvailableClubs', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns clubs on success', async () => {
    const client = new ZdrofitApiClient('https://example.com');
    client.setTokens('test');

    const clubs = [{ Id: 141, Name: 'Wola', FullName: 'Zdrofit Fort Wola', Address: 'Test', City: { Id: '1', Name: 'Warsaw', Country: 'PL' } }];
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(mockFetchResponse({ body: clubs }));

    const result = await client.getAvailableClubs();
    expect(result).toEqual(clubs);
  });

  it('throws on failure', async () => {
    const client = new ZdrofitApiClient('https://example.com');
    client.setTokens('test');

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      mockFetchResponse({ ok: false, status: 500, statusText: 'Internal Server Error' }),
    );

    await expect(client.getAvailableClubs()).rejects.toThrow('Failed to get clubs: 500 Internal Server Error');
  });
});

describe('ZdrofitApiClient getWeeklyClasses', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns weekly classes on success', async () => {
    const client = new ZdrofitApiClient('https://example.com');
    client.setTokens('test');

    const weeklyData: WeeklyClassesResponse = { CalendarData: [] };
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(mockFetchResponse({ body: weeklyData }));

    const result = await client.getWeeklyClasses(141, 6);
    expect(result).toEqual(weeklyData);

    expect(fetch).toHaveBeenCalledWith(
      'https://example.com/Classes/ClassCalendar/WeeklyClasses',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ clubId: 141, categoryId: null, timeTableId: null, trainerId: null, zoneId: null, daysInWeek: 6 }),
      }),
    );
  });

  it('throws on failure', async () => {
    const client = new ZdrofitApiClient('https://example.com');
    client.setTokens('test');

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      mockFetchResponse({ ok: false, status: 403, statusText: 'Forbidden' }),
    );

    await expect(client.getWeeklyClasses(141)).rejects.toThrow('Failed to get classes: 403 Forbidden');
  });
});

describe('ZdrofitApiClient bookClass', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('throws BookingError on API error response', async () => {
    const client = new ZdrofitApiClient('https://example.com');
    client.setTokens('test');

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      mockFetchResponse({
        ok: false,
        status: 422,
        statusText: 'Unprocessable Entity',
        body: { Status: 'Error', Message: 'Cannot book this class', Errors: [{ Message: 'Registration not open', Property: null, Code: 'RegistrationClosed', NestedBusinessErrors: [], Data: null }] },
      }),
    );

    try {
      await client.bookClass(12345, 141);
      expect.unreachable('should have thrown');
    } catch (err) {
      expect(err).toBeInstanceOf(BookingError);
      const bookingErr = err as BookingError;
      expect(bookingErr.status).toBe(422);
      expect(bookingErr.body.Message).toBe('Cannot book this class');
      expect(bookingErr.body.Errors?.[0].Code).toBe('RegistrationClosed');
    }
  });

  it('throws BookingError when response has Errors array', async () => {
    const client = new ZdrofitApiClient('https://example.com');
    client.setTokens('test');

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      mockFetchResponse({
        ok: true,
        status: 200,
        body: { Status: 'Error', Errors: [{ Message: 'Already booked', Property: null, Code: 'AlreadyBooked', NestedBusinessErrors: [], Data: null }] },
      }),
    );

    try {
      await client.bookClass(12345, 141);
      expect.unreachable('should have thrown');
    } catch (err) {
      expect(err).toBeInstanceOf(BookingError);
      expect((err as BookingError).message).toBe('AlreadyBooked: Already booked');
    }
  });

  it('falls back to statusText when no Message or Errors', async () => {
    const client = new ZdrofitApiClient('https://example.com');
    client.setTokens('test');

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      mockFetchResponse({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
        body: { Status: 'Error' },
      }),
    );

    try {
      await client.bookClass(12345, 141);
      expect.unreachable('should have thrown');
    } catch (err) {
      expect(err).toBeInstanceOf(BookingError);
      expect((err as BookingError).message).toBe('Internal Server Error');
    }
  });

  it('returns response on success', async () => {
    const client = new ZdrofitApiClient('https://example.com');
    client.setTokens('test');

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      mockFetchResponse({ body: { Status: 'Success' } }),
    );

    const result = await client.bookClass(12345, 141);
    expect(result.Status).toBe('Success');
  });

  it('sends correct payload with stringified clubId', async () => {
    const client = new ZdrofitApiClient('https://example.com');
    client.setTokens('test');

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      mockFetchResponse({ body: { Status: 'Success' } }),
    );

    await client.bookClass(99999, 141);

    expect(fetch).toHaveBeenCalledWith(
      'https://example.com/Classes/ClassCalendar/BookClass',
      expect.objectContaining({
        body: JSON.stringify({ classId: 99999, clubId: '141' }),
      }),
    );
  });

  it('throws generic Error when response is not valid JSON', async () => {
    const client = new ZdrofitApiClient('https://example.com');
    client.setTokens('test');

    const headers = new Headers();
    headers.set('content-type', 'text/html');
    headers.set('retry-after', '30');

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: false,
      status: 503,
      statusText: 'Service Unavailable',
      text: () => Promise.resolve('<html>Rate limited</html>'),
      headers,
    } as unknown as Response);

    await expect(client.bookClass(12345, 141)).rejects.toThrow(
      /BookClass HTTP 503.*text\/html.*Retry-After: 30.*Rate limited/,
    );
  });

  it('throws generic Error for non-JSON with empty body', async () => {
    const client = new ZdrofitApiClient('https://example.com');
    client.setTokens('test');

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: false,
      status: 502,
      statusText: 'Bad Gateway',
      text: () => Promise.resolve(''),
      headers: new Headers(),
    } as unknown as Response);

    await expect(client.bookClass(12345, 141)).rejects.toThrow(
      /BookClass HTTP 502.*\(empty body\)/,
    );
  });
});

describe('ZdrofitApiClient headers', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('includes Authorization header when authenticated', async () => {
    const client = new ZdrofitApiClient('https://example.com');
    client.setTokens('my-jwt');

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(mockFetchResponse({ body: [] }));

    await client.getAvailableClubs();

    const callHeaders = (fetch as any).mock.calls[0][1].headers;
    expect(callHeaders['Authorization']).toBe('Bearer my-jwt');
    expect(callHeaders['Cookie']).toBe('CpAuthToken=my-jwt');
  });

  it('includes Cookie header when cookie token is set', async () => {
    const client = new ZdrofitApiClient('https://example.com');
    client.setTokens('my-jwt', 'my-cookie');

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(mockFetchResponse({ body: [] }));

    await client.getAvailableClubs();

    const callHeaders = (fetch as any).mock.calls[0][1].headers;
    expect(callHeaders['Authorization']).toBe('Bearer my-jwt');
    expect(callHeaders['Cookie']).toBe('CpAuthToken=my-cookie');
  });

  it('omits auth headers when not authenticated', async () => {
    const client = new ZdrofitApiClient('https://example.com');

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      mockFetchResponse({ ok: false, status: 401, statusText: 'Unauthorized' }),
    );

    try { await client.getAvailableClubs(); } catch { /* expected */ }

    const callHeaders = (fetch as any).mock.calls[0][1].headers;
    expect(callHeaders['Authorization']).toBeUndefined();
    expect(callHeaders['Cookie']).toBeUndefined();
  });
});

describe('ZdrofitApiClient refreshAuth', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('re-logs in with stored credentials', async () => {
    const client = new ZdrofitApiClient('https://example.com');
    const headers = new Headers();
    headers.set('jwt-token', 'token-1');

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      mockFetchResponse({ body: { User: null, State: 'Ok' }, headers }),
    );

    await client.login('user@test.com', 'secret');
    expect(client.isAuthenticated()).toBe(true);

    const headers2 = new Headers();
    headers2.set('jwt-token', 'token-2');
    vi.mocked(fetch).mockResolvedValueOnce(
      mockFetchResponse({ body: { User: null, State: 'Ok' }, headers: headers2 }),
    );

    await client.refreshAuth();
    expect(client.getToken()).toBe('token-2');
  });

  it('does nothing when no credentials are stored', async () => {
    const client = new ZdrofitApiClient('https://example.com');
    client.setTokens('pre-set-token');

    vi.spyOn(globalThis, 'fetch');
    await client.refreshAuth();

    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('ZdrofitApiClient getToken', () => {
  it('returns null when not authenticated', () => {
    const client = new ZdrofitApiClient('https://example.com');
    expect(client.getToken()).toBeNull();
  });

  it('returns the jwt token after setTokens', () => {
    const client = new ZdrofitApiClient('https://example.com');
    client.setTokens('my-token');
    expect(client.getToken()).toBe('my-token');
  });
});

describe('ZdrofitApiClient debug logging', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('logs curl command when debug is enabled', async () => {
    const client = new ZdrofitApiClient('https://example.com');
    client.setTokens('test-jwt', 'test-cookie');
    client.debug = true;

    const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      mockFetchResponse({ body: { Status: 'Success' } }),
    );

    await client.bookClass(123, 141);

    expect(consoleSpy).toHaveBeenCalledWith(
      expect.stringContaining('[DEBUG] POST'),
    );
    expect(consoleSpy).toHaveBeenCalledWith(
      expect.stringContaining("curl 'https://example.com/Classes/ClassCalendar/BookClass'"),
    );
  });

  it('does not log when debug is disabled', async () => {
    const client = new ZdrofitApiClient('https://example.com');
    client.setTokens('test');

    const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      mockFetchResponse({ body: { Status: 'Success' } }),
    );

    await client.bookClass(123, 141);

    expect(consoleSpy).not.toHaveBeenCalled();
  });
});

describe('isTokenFresh', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns true when token expires in more than 24 hours', () => {
    const exp = Math.floor((Date.now() + 25 * 60 * 60 * 1000) / 1000);
    expect(isTokenFresh(makeJwt(exp))).toBe(true);
  });

  it('returns false when token expires in less than 24 hours', () => {
    const exp = Math.floor((Date.now() + 23 * 60 * 60 * 1000) / 1000);
    expect(isTokenFresh(makeJwt(exp))).toBe(false);
  });

  it('returns false when token is already expired', () => {
    const exp = Math.floor((Date.now() - 60 * 1000) / 1000);
    expect(isTokenFresh(makeJwt(exp))).toBe(false);
  });

  it('returns false for exactly 24 hours remaining', () => {
    const exp = Math.floor((Date.now() + 24 * 60 * 60 * 1000) / 1000);
    expect(isTokenFresh(makeJwt(exp))).toBe(false);
  });

  it('returns false for empty string', () => {
    expect(isTokenFresh('')).toBe(false);
  });

  it('returns false for malformed token', () => {
    expect(isTokenFresh('not-a-jwt')).toBe(false);
  });

  it('returns false for token with invalid base64 payload', () => {
    expect(isTokenFresh('header.!!!invalid!!!.signature')).toBe(false);
  });

  it('returns false for token with no exp claim', () => {
    const header = Buffer.from('{}').toString('base64url');
    const payload = Buffer.from(JSON.stringify({ sub: '123' })).toString('base64url');
    expect(isTokenFresh(`${header}.${payload}.sig`)).toBe(false);
  });
});
