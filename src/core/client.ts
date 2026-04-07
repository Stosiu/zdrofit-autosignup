import {
  BookingError,
  type LoginRequest,
  type LoginResponse,
  type Club,
  type WeeklyClassesRequest,
  type WeeklyClassesResponse,
  type BookClassResponse,
} from './types.js';
import type { AuthConfig } from './types.js';

const TOKEN_REFRESH_THRESHOLD_MS = 24 * 60 * 60 * 1000;

export function isTokenFresh(token: string): boolean {
  try {
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
    const expiresAt = payload.exp * 1000;
    return expiresAt - Date.now() > TOKEN_REFRESH_THRESHOLD_MS;
  } catch {
    return false;
  }
}

export class ZdrofitApiClient {
  private baseUrl: string;
  private jwtToken: string | null = null;
  private cookieToken: string | null = null;
  private credentials: { email: string; password: string } | null = null;
  debug = false;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  private logCurl(url: string, options: { method: string; headers: Record<string, string>; body?: string }): void {
    if (!this.debug) return;
    const parts = [`curl '${url}'`];
    for (const [k, v] of Object.entries(options.headers)) {
      if (k === 'Cookie') {
        parts.push(`  -b '${v}'`);
      } else {
        parts.push(`  -H '${k}: ${v}'`);
      }
    }
    if (options.body) {
      parts.push(`  --data-raw '${options.body}'`);
    }
    console.log(`\n[DEBUG] ${options.method} ${url}\n${parts.join(' \\\n')}\n`);
  }

  private get headers(): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json;charset=UTF-8',
      'Accept': 'application/json, text/plain, */*',
      'Accept-Language': 'en-US,en;q=0.9',
      'CP-LANG': 'en',
      'CP-MODE': 'desktop',
      'X-Requested-With': 'XMLHttpRequest',
      'Origin': 'https://zdrofit.perfectgym.pl',
      'Referer': 'https://zdrofit.perfectgym.pl/ClientPortal2/',
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/144.0.0.0 Safari/537.36',
      'sec-ch-ua': '"Not(A:Brand";v="8", "Chromium";v="144", "Google Chrome";v="144"',
      'sec-ch-ua-mobile': '?0',
      'sec-ch-ua-platform': '"macOS"',
      'Sec-Fetch-Dest': 'empty',
      'Sec-Fetch-Mode': 'cors',
      'Sec-Fetch-Site': 'same-origin',
    };

    if (this.jwtToken) {
      headers['Authorization'] = `Bearer ${this.jwtToken}`;
    }

    if (this.cookieToken) {
      headers['Cookie'] = `CpAuthToken=${this.cookieToken}`;
    }

    return headers;
  }

  setTokens(bearer: string, cookie?: string): void {
    this.jwtToken = bearer;
    this.cookieToken = cookie ?? bearer;
  }

  async authenticate(auth: AuthConfig): Promise<LoginResponse | null> {
    if (auth.token) {
      this.setTokens(auth.token.bearer, auth.token.cookie);
      console.log('Using pre-generated token authentication');
      return null;
    }

    if (auth.credentials) {
      return this.login(auth.credentials.email, auth.credentials.password);
    }

    throw new Error('No authentication method provided');
  }

  async login(email: string, password: string): Promise<LoginResponse> {
    const payload: LoginRequest = {
      RememberMe: true,
      Login: email,
      Password: password,
    };

    const response = await fetch(`${this.baseUrl}/Auth/Login`, {
      method: 'POST',
      headers: this.headers,
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`Login failed: ${response.status} ${response.statusText}`);
    }

    const jwtToken = response.headers.get('jwt-token');
    if (jwtToken) {
      this.jwtToken = jwtToken;
      this.cookieToken = jwtToken;
    }

    this.credentials = { email, password };

    return response.json();
  }

  async refreshAuth(): Promise<void> {
    if (!this.credentials) return;
    await this.login(this.credentials.email, this.credentials.password);
  }

  async getAvailableClubs(): Promise<Club[]> {
    const response = await fetch(`${this.baseUrl}/Clubs/GetAvailableClassesClubs`, {
      method: 'GET',
      headers: this.headers,
    });

    if (!response.ok) {
      throw new Error(`Failed to get clubs: ${response.status} ${response.statusText}`);
    }

    return response.json();
  }

  async getWeeklyClasses(clubId: number, daysInWeek: number = 6): Promise<WeeklyClassesResponse> {
    const payload: WeeklyClassesRequest = {
      clubId,
      categoryId: null,
      timeTableId: null,
      trainerId: null,
      zoneId: null,
      daysInWeek,
    };

    const response = await fetch(`${this.baseUrl}/Classes/ClassCalendar/WeeklyClasses`, {
      method: 'POST',
      headers: {
        ...this.headers,
        'X-Hash': `#/Classes/${clubId}/Calendar`,
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`Failed to get classes: ${response.status} ${response.statusText}`);
    }

    return response.json();
  }

  async bookClass(classId: number, clubId: number): Promise<BookClassResponse> {
    const payload = {
      classId,
      clubId: String(clubId),
    };

    const url = `${this.baseUrl}/Classes/ClassCalendar/BookClass`;
    const reqHeaders = { ...this.headers, 'X-Hash': `#/Classes/${clubId}/Calendar` };
    this.logCurl(url, { method: 'POST', headers: reqHeaders, body: JSON.stringify(payload) });

    const response = await fetch(url, {
      method: 'POST',
      headers: reqHeaders,
      body: JSON.stringify(payload),
    });

    const text = await response.text();
    let result: BookClassResponse;
    try {
      result = JSON.parse(text);
    } catch {
      const contentType = response.headers.get('content-type') ?? '(no content-type)';
      const retryAfter = response.headers.get('retry-after');
      let detail = `BookClass HTTP ${response.status} [${contentType}]`;
      if (retryAfter) detail += ` Retry-After: ${retryAfter}`;
      detail += `: ${text.slice(0, 500) || '(empty body)'}`;
      throw new Error(detail);
    }

    if (!response.ok || result.Errors?.length) {
      const errorMessages = result.Errors?.map((e) => `${e.Code}: ${e.Message}`).join(', ');
      throw new BookingError(
        result.Message || errorMessages || response.statusText,
        response.status,
        result,
      );
    }

    return result;
  }

  getToken(): string | null {
    return this.jwtToken;
  }

  isAuthenticated(): boolean {
    return this.jwtToken !== null;
  }
}
