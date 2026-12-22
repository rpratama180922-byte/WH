import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  onAuthStateChanged,
  signOut,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const GOOGLE_DRIVE_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/spreadsheets',
] as const;
export const GOOGLE_IDENTITY_SCOPES = [] as const;

export const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleIdentityProvider = new GoogleAuthProvider();
googleIdentityProvider.setCustomParameters({ prompt: 'select_account' });

export const googleDriveAuthProvider = new GoogleAuthProvider();
for (const scope of GOOGLE_DRIVE_SCOPES) {
  googleDriveAuthProvider.addScope(scope);
}
googleDriveAuthProvider.setCustomParameters({ prompt: 'select_account' });

let isSigningIn = false;
// Strictly in-memory cache (never persisted in localStorage/sessionStorage)
let cachedDriveAccessToken: string | null = null;

export async function googleIdentitySignIn(): Promise<void> {
  await signInWithRedirect(auth, googleIdentityProvider);
}

export async function googleCloudSignIn(): Promise<User> {
  isSigningIn = true;
  try {
    const result = await signInWithPopup(auth, googleIdentityProvider);
    return result.user;
  } catch (err) {
    const code = (err as { code?: string } | null)?.code;
    if (code === 'auth/unauthorized-domain') {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'domain ini';
      throw new Error(
        `Domain "${host}" belum diizinkan di Firebase Authentication (proyek ${firebaseConfig.projectId}). Tambahkan domain tersebut di Firebase Console → Authentication → Settings → Authorized domains.`
      );
    }
    if (code === 'auth/popup-blocked') {
      throw new Error('Popup login Google diblokir oleh browser. Izinkan popup untuk situs ini lalu coba lagi.');
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      throw new Error('Proses masuk Google dibatalkan sebelum selesai.');
    }
    if (code === 'auth/network-request-failed') {
      throw new Error('Gagal terhubung ke layanan autentikasi Google. Periksa koneksi internet Anda.');
    }
    throw err;
  } finally {
    isSigningIn = false;
  }
}

export async function getRedirectIdentityResult(): Promise<User | null> {
  const result = await getRedirectResult(auth);
  return result?.user ?? null;
}

export async function getGoogleIdentityIdToken(forceRefresh = false): Promise<string | null> {
  const user = auth.currentUser;
  return user ? user.getIdToken(forceRefresh) : null;
}

export function subscribeToGoogleIdentity(
  onChange: (user: User | null) => void
): () => void {
  return onAuthStateChanged(auth, (user) => {
    if (!user) {
      cachedDriveAccessToken = null;
    }
    onChange(user);
  });
}

export async function googleIdentitySignOut(): Promise<void> {
  cachedDriveAccessToken = null;
  await signOut(auth);
}

export function initGoogleDriveAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthMissing?: (user: User | null) => void
) {
  return onAuthStateChanged(auth, (user) => {
    if (user) {
      if (cachedDriveAccessToken) {
        onAuthSuccess?.(user, cachedDriveAccessToken);
      } else if (!isSigningIn) {
        cachedDriveAccessToken = null;
        onAuthMissing?.(user);
      }
    } else {
      cachedDriveAccessToken = null;
      onAuthMissing?.(null);
    }
  });
}

export async function googleDriveSignIn(): Promise<{ user: User; accessToken: string }> {
  isSigningIn = true;
  try {
    const result = await signInWithPopup(auth, googleDriveAuthProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Gagal memperoleh token akses Google Drive & Sheets. Pastikan popup izin disetujui.');
    }
    cachedDriveAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedDriveAccessToken };
  } catch (err) {
    const code = (err as { code?: string } | null)?.code;
    if (code === 'auth/unauthorized-domain') {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'domain ini';
      throw new Error(
        `Domain "${host}" belum diizinkan di Firebase Authentication (proyek ${firebaseConfig.projectId}). Tambahkan domain tersebut di Firebase Console → Authentication → Settings → Authorized domains.`
      );
    }
    if (code === 'auth/popup-blocked') {
      throw new Error('Popup login Google diblokir oleh browser. Izinkan popup untuk situs ini lalu coba lagi.');
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      throw new Error('Proses masuk Google dibatalkan sebelum selesai.');
    }
    if (code === 'auth/network-request-failed') {
      throw new Error('Gagal terhubung ke layanan autentikasi Google. Periksa koneksi internet Anda.');
    }
    throw err;
  } finally {
    isSigningIn = false;
  }
}

export function getCachedDriveAccessToken(): string | null {
  return cachedDriveAccessToken;
}

export function clearCachedDriveAccessToken(): void {
  cachedDriveAccessToken = null;
}

export async function googleDriveSignOut(): Promise<void> {
  cachedDriveAccessToken = null;
  await signOut(auth);
}
