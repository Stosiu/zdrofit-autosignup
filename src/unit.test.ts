import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ZdrofitApiClient } from './api-client.js';
import { BookingError } from './types.js';
import type { ClassItem, WeeklyClassesResponse } from './types.js';
import { isClassBookable } from './services/class.js';

function makeClass(overrides: Partial<ClassItem> = {}): ClassItem {
  return {
    Id: 1000,
    Status: 'Bookable',
    StatusReason: null,
    Name: 'Intro Reformer',
    StartTime: '2026-03-03T10:00:00',
    Duration: 'PT55M',
    BookingIndicator: { Indicator: 4, Limit: 14, Available: 10 },
    Trainer: 'Test Trainer',
    Users: [],
    HasRelatives: false,
    AllowBookSeatNumber: false,
    IsClassAvailableOnline: false,
    ...overrides,
  };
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
    headers: overrides.headers ?? new Headers(),
  } as unknown as Response;
}

// ── BookingError ────────────────────────────────────────────────────

describe('BookingError', () => {
  it('includes status and body', () => {
    const body = { Status: 'Error', Message: 'Class full', Errors: [{ Message: 'No spots', Property: null, Code: 'NoSpots', NestedBusinessErrors: [], Data: null }] };
    const err = new BookingError('Class full', 400, body);

    expect(err).toBeInstanceOf(Error);
    expect(err.name).toBe('BookingError');
    expect(err.message).toBe('Class full');
    expect(err.status).toBe(400);
    expect(err.body).toBe(body);
  });
});

// ── ZdrofitApiClient auth ───────────────────────────────────────────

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

// ── ZdrofitApiClient login ──────────────────────────────────────────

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

// ── ZdrofitApiClient getAvailableClubs ──────────────────────────────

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

// ── ZdrofitApiClient getWeeklyClasses ───────────────────────────────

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

// ── ZdrofitApiClient bookClass ──────────────────────────────────────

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
});

// ── ZdrofitApiClient headers ────────────────────────────────────────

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
    expect(callHeaders['Cookie']).toBeUndefined();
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

// ── isClassBookable ─────────────────────────────────────────────────

describe('isClassBookable', () => {
  it('returns bookable for Bookable status', () => {
    const result = isClassBookable('Bookable', null, '2099-01-01T10:00:00');
    expect(result).toEqual({ canBook: true, reason: 'bookable' });
  });

  it('returns awaitable for Awaitable status', () => {
    const result = isClassBookable('Awaitable', null, '2099-01-01T10:00:00');
    expect(result).toEqual({ canBook: true, reason: 'awaitable' });
  });

  it('returns too-soon when "Too soon to book" and start time is in the future', () => {
    const futureTime = new Date(Date.now() + 86400000).toISOString();
    const result = isClassBookable('Unavailable', 'Too soon to book', futureTime);
    expect(result).toEqual({ canBook: false, reason: 'too-soon' });
  });

  it('overrides "too soon" when class start time has passed', () => {
    const pastTime = new Date(Date.now() - 3600000).toISOString();
    const result = isClassBookable('Unavailable', 'Too soon to book', pastTime);
    expect(result).toEqual({ canBook: true, reason: 'past-start-override' });
  });

  it('returns unavailable for FullBooked status', () => {
    const result = isClassBookable('FullBooked', null, '2099-01-01T10:00:00');
    expect(result).toEqual({ canBook: false, reason: 'unavailable' });
  });

  it('returns unavailable for Unavailable without "too soon" reason', () => {
    const result = isClassBookable('Unavailable', 'Some other reason', '2099-01-01T10:00:00');
    expect(result).toEqual({ canBook: false, reason: 'unavailable' });
  });

  it('returns unavailable for Unavailable with null reason', () => {
    const result = isClassBookable('Unavailable', null, '2099-01-01T10:00:00');
    expect(result).toEqual({ canBook: false, reason: 'unavailable' });
  });
});
