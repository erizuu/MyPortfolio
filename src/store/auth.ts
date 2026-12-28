const AUTH_SESSION_KEY = 'rhizmon_cms_auth_session_v2';

const DEFAULT_ADMIN_EMAIL = 'rhizmonpoquiz@gmail.com';
const DEFAULT_ADMIN_PASSWORD = 'adminpassword123';

export interface AuthSession {
  authenticated: boolean;
  email: string;
  mode: 'env' | 'local-default';
  loggedInAt: string;
}

export function getExpectedEmail(): string {
  return (import.meta.env.VITE_ADMIN_EMAIL ?? DEFAULT_ADMIN_EMAIL).trim() || DEFAULT_ADMIN_EMAIL;
}

export function isCustomEnvAuthConfigured(): boolean {
  const envEmail = (import.meta.env.VITE_ADMIN_EMAIL ?? '').trim();
  const envPass = (import.meta.env.VITE_ADMIN_PASSWORD ?? '').trim();
  const envHash = (import.meta.env.VITE_ADMIN_PASSWORD_SHA256 ?? '').trim();
  return Boolean(
    envHash ||
      (envPass && envPass !== DEFAULT_ADMIN_PASSWORD) ||
      (envEmail && envEmail.toLowerCase() !== DEFAULT_ADMIN_EMAIL.toLowerCase())
  );
}

async function sha256Hex(input: string): Promise<string> {
  if (!window.crypto?.subtle) return '';
  const data = new TextEncoder().encode(input);
  const digest = await window.crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function getAuthSession(): AuthSession | null {
  try {
    const raw = sessionStorage.getItem(AUTH_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (parsed && parsed.authenticated && typeof parsed.email === 'string') {
      return parsed;
    }
  } catch {
    // ignore storage access issues
  }
  return null;
}

export function logoutAdmin(): void {
  try {
    sessionStorage.removeItem(AUTH_SESSION_KEY);
  } catch {
    // ignore
  }
}

function saveSession(session: AuthSession): void {
  try {
    sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));
  } catch {
    // ignore
  }
}

export async function loginAdmin(
  emailInput: string,
  passwordInput: string
): Promise<{ ok: true; session: AuthSession } | { ok: false; error: string }> {
  const email = emailInput.trim();
  const expectedEmail = getExpectedEmail();

  if (email.toLowerCase() !== expectedEmail.toLowerCase()) {
    return { ok: false, error: 'Invalid admin email address.' };
  }

  const envHash = (import.meta.env.VITE_ADMIN_PASSWORD_SHA256 ?? '').trim().toLowerCase();
  const envPass = (import.meta.env.VITE_ADMIN_PASSWORD ?? '').trim();

  if (envHash) {
    const candidateHash = await sha256Hex(passwordInput);
    if (candidateHash !== envHash) {
      return { ok: false, error: 'Invalid password.' };
    }
    const session: AuthSession = {
      authenticated: true,
      email: expectedEmail,
      mode: 'env',
      loggedInAt: new Date().toISOString(),
    };
    saveSession(session);
    return { ok: true, session };
  }

  const expectedPass = envPass || DEFAULT_ADMIN_PASSWORD;
  if (passwordInput !== expectedPass) {
    return { ok: false, error: 'Invalid password.' };
  }

  const session: AuthSession = {
    authenticated: true,
    email: expectedEmail,
    mode: isCustomEnvAuthConfigured() ? 'env' : 'local-default',
    loggedInAt: new Date().toISOString(),
  };
  saveSession(session);
  return { ok: true, session };
}
