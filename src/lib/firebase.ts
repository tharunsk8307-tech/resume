import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithCredential,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import type { UserProfile } from '../shared/types.ts';

declare global {
  interface Window {
    SkillvexAndroid?: {
      signInWithGoogle?: () => void;
    };
    onNativeGoogleToken?: (idToken: string) => Promise<void>;
  }
}

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({ prompt: 'select_account' });

// Hold non-Firebase email session token strictly in memory (never localStorage/sessionStorage).
let localSessionToken: string | null = null;

export function setLocalSessionToken(token: string | null) {
  localSessionToken = token;
}

export function getLocalSessionToken(): string | null {
  return localSessionToken;
}

export const signInWithGoogle = () => {
  localSessionToken = null;
  return signInWithPopup(auth, googleAuthProvider);
};

export const signInWithNativeGoogleToken = async (idToken: string) => {
  if (!idToken || typeof idToken !== 'string') {
    throw new Error('Missing Google ID token.');
  }
  localSessionToken = null;
  const credential = GoogleAuthProvider.credential(idToken);
  return signInWithCredential(auth, credential);
};

if (typeof window !== 'undefined') {
  window.onNativeGoogleToken = async (idToken: string) => {
    try {
      await signInWithNativeGoogleToken(idToken);
      window.dispatchEvent(new CustomEvent('skillvex:native-google-done'));
    } catch (err) {
      window.dispatchEvent(new CustomEvent('skillvex:native-google-error', { detail: err }));
    }
  };
}

async function parseAuthJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      typeof (data as { error?: unknown }).error === 'string'
        ? (data as { error: string }).error
        : 'Authentication failed. Please try again.';
    throw new Error(msg);
  }
  return data as T;
}

export async function signInWithEmail(email: string, password: string) {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await parseAuthJson<{ token: string; user: UserProfile }>(res);
  localSessionToken = data.token;
  return data;
}

export async function registerWithEmail(fullName: string, email: string, password: string) {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullName, email, password }),
  });
  const data = await parseAuthJson<{
    token: string;
    user: UserProfile;
    verificationEmailSent?: boolean;
    emailDeliveryConfigured?: boolean;
  }>(res);
  localSessionToken = data.token;
  return data;
}

export async function requestPasswordReset(email: string) {
  const res = await fetch('/api/auth/forgot', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  return parseAuthJson<{ sent?: boolean; emailDeliveryConfigured?: boolean; message: string }>(res);
}

export async function resetPasswordWithToken(token: string, newPassword: string) {
  const res = await fetch('/api/auth/reset-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, newPassword }),
  });
  return parseAuthJson<{ ok: boolean; message: string }>(res);
}

export async function verifyEmailToken(token: string) {
  const res = await fetch('/api/auth/verify-email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }),
  });
  return parseAuthJson<{ verified: boolean; user?: UserProfile; message: string }>(res);
}

export async function resendVerificationEmail() {
  const res = await authFetch('/api/auth/resend-verification', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
  return parseAuthJson<{ sent?: boolean; alreadyVerified?: boolean; emailDeliveryConfigured?: boolean; message: string }>(res);
}

export async function changeAccountPassword(currentPassword: string, newPassword: string) {
  const res = await authFetch('/api/auth/change-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  return parseAuthJson<{ ok: boolean; message: string }>(res);
}

export async function createMobileOAuthCode() {
  const res = await authFetch('/api/auth/mobile-oauth/create-code', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
  return parseAuthJson<{ code: string; redirectUrl: string; fallbackUrl: string }>(res);
}

export async function exchangeMobileOAuthCode(code: string) {
  const res = await fetch('/api/auth/mobile-oauth/exchange', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  const data = await parseAuthJson<{ token: string; user: UserProfile }>(res);
  localSessionToken = data.token;
  return data;
}

export function isSkillvexAndroidWebView(): boolean {
  const w = window as unknown as {
    __SKILLVEX_ANDROID_APP__?: boolean;
    SkillvexAuthBridge?: { openGoogleSignIn?: () => void };
  };
  return Boolean(w.__SKILLVEX_ANDROID_APP__ && w.SkillvexAuthBridge?.openGoogleSignIn);
}

export async function logOut() {
  localSessionToken = null;
  await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
  if (auth.currentUser) {
    await signOut(auth);
  }
}

export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (localSessionToken) {
    headers.set('Authorization', `Bearer ${localSessionToken}`);
    return fetch(input, { ...init, headers });
  }

  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in to continue.');
  }
  const token = await user.getIdToken();
  headers.set('Authorization', `Bearer ${token}`);
  return fetch(input, { ...init, headers });
}
