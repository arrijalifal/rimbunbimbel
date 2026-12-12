export interface AuthUser {
  username: string;
  role: 'Murid' | 'Guru' | string;
}

let cachedUser: AuthUser | null = null;
let inFlightRequest: Promise<AuthUser | null> | null = null;

export async function getCurrentUser(): Promise<AuthUser | null> {
  if (cachedUser) return cachedUser;
  if (inFlightRequest) return inFlightRequest;

  inFlightRequest = (async () => {
    try {
      const response = await fetch('/api/auth/me');
      if (!response.ok) return null;
      const data = await response.json();
      if (data?.user?.username) {
        cachedUser = {
          username: data.user.username,
          role: data.user.role || 'Murid',
        };
        return cachedUser;
      }
      return null;
    } catch {
      return null;
    } finally {
      inFlightRequest = null;
    }
  })();

  return inFlightRequest;
}

export function getCachedCurrentUser(): AuthUser | null {
  return cachedUser;
}

export function setCurrentUserCache(user: AuthUser): void {
  cachedUser = {
    username: user.username,
    role: user.role || 'Murid',
  };
  inFlightRequest = null;
}

export function clearCurrentUserCache(): void {
  cachedUser = null;
  inFlightRequest = null;
}
