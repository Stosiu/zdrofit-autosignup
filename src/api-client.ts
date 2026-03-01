import {
  BookingError,
  type LoginRequest,
  type LoginResponse,
  type Club,
  type WeeklyClassesRequest,
  type WeeklyClassesResponse,
  type ClassItem,
  type BookClassResponse,
} from './types.js';
import type { ClassSearchConfig, AuthConfig } from './config.js';

export class ZdrofitApiClient {
  private baseUrl: string;
  private jwtToken: string | null = null;
  private cookieToken: string | null = null;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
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

  /**
   * Authenticate using pre-generated tokens (bypasses bot protection)
   */
  setTokens(bearer: string, cookie?: string): void {
    this.jwtToken = bearer;
    if (cookie) {
      this.cookieToken = cookie;
    }
  }

  /**
   * Authenticate based on config (token or credentials)
   */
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
    }

    return response.json();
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

    const response = await fetch(`${this.baseUrl}/Classes/ClassCalendar/BookClass`, {
      method: 'POST',
      headers: {
        ...this.headers,
        'X-Hash': `#/Classes/${clubId}/Calendar`,
      },
      body: JSON.stringify(payload),
    });

    const result: BookClassResponse = await response.json();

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

  findMatchingClasses(
    weeklyClasses: WeeklyClassesResponse,
    searchConfig: ClassSearchConfig
  ): ClassItem[] {
    const matchingClasses: ClassItem[] = [];
    const namePattern = searchConfig.nameContains.toLowerCase();

    for (const zone of weeklyClasses.CalendarData) {
      for (const hourBlock of zone.ClassesPerHour) {
        for (const dayClasses of hourBlock.ClassesPerDay) {
          for (const classItem of dayClasses) {
            if (!this.matchesSearchCriteria(classItem, searchConfig, namePattern)) {
              continue;
            }
            matchingClasses.push(classItem);
          }
        }
      }
    }

    return matchingClasses.sort(
      (a, b) => new Date(a.StartTime).getTime() - new Date(b.StartTime).getTime()
    );
  }

  private matchesSearchCriteria(
    classItem: ClassItem,
    config: ClassSearchConfig,
    namePattern: string
  ): boolean {
    if (!classItem.Name.toLowerCase().includes(namePattern)) {
      return false;
    }

    const classHour = new Date(classItem.StartTime).getHours();
    if (classHour < config.minHour || classHour > config.maxHour) {
      return false;
    }

    if (!config.allowedStatuses.includes(classItem.Status)) {
      return false;
    }

    if (
      config.minAvailableSpots !== undefined &&
      classItem.BookingIndicator.Available < config.minAvailableSpots
    ) {
      return false;
    }

    return true;
  }

  isAuthenticated(): boolean {
    return this.jwtToken !== null;
  }
}
