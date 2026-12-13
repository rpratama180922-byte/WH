import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  onAuthStateChanged,
  signOut,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const GOOGLE_DRIVE_SCOPES = ['https://www.googleapis.com/auth/drive.file'] as const;

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();
for (const scope of GOOGLE_DRIVE_SCOPES) {
  googleAuthProvider.addScope(scope);
}
googleAuthProvider.setCustomParameters({ prompt: 'select_account' });

let isSigningIn = false;
let cachedDriveAccessToken: string | null = null;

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
    const result = await signInWithPopup(auth, googleAuthProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Gagal memperoleh token akses Google Drive. Pastikan popup izin disetujui.');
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
