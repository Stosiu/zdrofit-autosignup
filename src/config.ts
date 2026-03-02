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
