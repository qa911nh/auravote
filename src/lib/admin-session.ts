const ADMIN_PASSWORD_KEY = "auravote_admin_password";

export function getAdminPassword(): string | null {
  return sessionStorage.getItem(ADMIN_PASSWORD_KEY);
}

export function requireAdminPassword(): string {
  const password = getAdminPassword();
  if (!password) throw new Error("Admin login required");
  return password;
}

export function setAdminPassword(password: string): void {
  sessionStorage.setItem(ADMIN_PASSWORD_KEY, password);
}

export function clearAdminPassword(): void {
  sessionStorage.removeItem(ADMIN_PASSWORD_KEY);
}
