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

export interface LoginRequest {
  RememberMe: boolean;
  Login: string;
  Password: string;
}

export interface LoginResponse {
  User: {
    Member: {
      Id: number;
      UserNumber: string;
      FirstName: string;
      LastName: string;
      Email: string;
      HomeClubId: number;
      DefaultClubId: number;
    } | null;
    Roles: string[];
  };
  State: string;
}

export interface Club {
  Id: number;
  Name: string;
  FullName: string;
  Address: string;
  City: {
    Id: string;
    Name: string;
    Country: string;
  };
}

export interface BookingIndicator {
  Indicator: number;
  Limit: number;
  Available: number;
}

export type ClassStatus = 'Bookable' | 'Awaitable' | 'FullBooked' | 'Unavailable' | (string & {});

export interface ClassItem {
  Id: number;
  Status: ClassStatus;
  StatusReason: string | null;
  Name: string;
  StartTime: string;
  Duration: string;
  BookingIndicator: BookingIndicator;
  Trainer: string;
  Users: unknown[];
  HasRelatives: boolean;
  AllowBookSeatNumber: boolean;
  IsClassAvailableOnline: boolean;
}

export interface ClassesPerHour {
  Hour: string;
  ClassesPerDay: ClassItem[][];
}

export interface CalendarZone {
  ZoneName: string;
  ClassesPerHour: ClassesPerHour[];
}

export interface WeeklyClassesRequest {
  clubId: number;
  categoryId?: number | null;
  timeTableId?: number | null;
  trainerId?: number | null;
  zoneId?: number | null;
  daysInWeek: number;
}

export interface WeeklyClassesResponse {
  CalendarData: CalendarZone[];
}

export interface BookClassRequest {
  classId: number;
  clubId: string;
}

export interface BookClassErrorDetail {
  Message: string;
  Property: string | null;
  Code: string;
  NestedBusinessErrors: unknown[];
  Data: unknown;
}

export interface BookClassResponse {
  Status: string;
  Message?: string;
  Errors?: BookClassErrorDetail[];
}

export class BookingError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly body: BookClassResponse,
  ) {
    super(message);
    this.name = 'BookingError';
  }
}
