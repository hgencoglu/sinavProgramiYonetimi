export interface AuthUser {
  uid: string;
  displayName: string;
  email?: string | null;
}

export interface IAuthProvider {
  authenticate(username: string, password: string): Promise<AuthUser>;
}
