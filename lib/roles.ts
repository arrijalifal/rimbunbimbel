export type UserRole = 'Murid' | 'Guru' | 'Admin';

export function isGuruOrAdmin(role?: string | null): boolean {
  return role === 'Guru' || role === 'Admin';
}

export function isAdmin(role?: string | null): boolean {
  return role === 'Admin';
}
