export interface OfflinePortfolioSnapshot {
  version: number;
  workspaceUserId: string;
  activePortfolioId: string;
  savedAt: string;
  portfolios: unknown[];
  watchlists: unknown[];
  alerts: unknown[];
  theses: unknown[];
  notes: unknown[];
}

export type VaultKeyDerivation = 'PBKDF2' | 'DEVICE_KEY' | 'NONE';

export interface OfflineVaultMetadata {
  version: number;
  workspaceUserId: string;
  lastSyncedAt: string | null;
  encrypted: boolean;
  algorithm: 'AES-GCM-256' | 'LOCAL_ENCODING';
  keyDerivation: VaultKeyDerivation;
  passphraseProtected: boolean;
  awaitingPassphraseUnlock: boolean;
  portfolioCount: number;
  transactionCount: number;
  watchlistCount: number;
  thesisCount: number;
  payloadBytes: number;
  checksum: string;
}

export interface EncryptedVaultEnvelope {
  version: 2;
  workspaceUserId: string;
  lastSyncedAt: string;
  encrypted: boolean;
  algorithm: 'AES-GCM-256' | 'LOCAL_ENCODING';
  keyDerivation?: 'PBKDF2' | 'DEVICE_KEY';
  saltBase64?: string;
  kdfIterations?: number;
  ivBase64: string;
  ciphertextBase64: string;
  checksum: string;
  portfolioCount: number;
  transactionCount: number;
  watchlistCount: number;
  thesisCount: number;
  payloadBytes: number;
}

export interface VaultBackupInspection {
  valid: boolean;
  workspaceUserId: string;
  lastSyncedAt: string | null;
  encrypted: boolean;
  algorithm: 'AES-GCM-256' | 'LOCAL_ENCODING';
  keyDerivation: VaultKeyDerivation;
  portfolioCount: number;
  transactionCount: number;
  watchlistCount: number;
  thesisCount: number;
  checksum: string;
}

const VAULT_KEY_STORAGE = 'wt_offline_vault_key_v1';
const VAULT_DATA_PREFIX = 'wt_offline_encrypted_vault_v2:';
const VAULT_KDF_MODE_PREFIX = 'wt_offline_vault_kdf_v1:';
const PBKDF2_ITERATIONS = 100_000;

// In-memory session cache only (passphrase is never persisted in localStorage)
const sessionPassphraseByUser = new Map<string, string>();

function getWebCrypto(): Crypto | null {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
    return globalThis.crypto;
  }
  return null;
}

function getLocalStorageSafe(): Storage | null {
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  const g = globalThis as { localStorage?: Storage };
  return g.localStorage ?? null;
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function fnvChecksum(text: string): string {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).toUpperCase().padStart(8, '0');
}

function getVaultStorageKey(workspaceUserId: string): string {
  return `${VAULT_DATA_PREFIX}${workspaceUserId || 'default'}`;
}

function getKdfModeStorageKey(workspaceUserId: string): string {
  return `${VAULT_KDF_MODE_PREFIX}${workspaceUserId || 'default'}`;
}

export function setSessionVaultPassphrase(workspaceUserId: string, passphrase: string | null): void {
  const key = workspaceUserId || 'default';
  const store = getLocalStorageSafe();
  if (passphrase && passphrase.trim().length > 0) {
    sessionPassphraseByUser.set(key, passphrase.trim());
    if (store) {
      try {
        store.setItem(getKdfModeStorageKey(key), 'PBKDF2');
      } catch {
        // ignore quota errors
      }
    }
  } else {
    sessionPassphraseByUser.delete(key);
    if (store) {
      try {
        store.removeItem(getKdfModeStorageKey(key));
      } catch {
        // ignore
      }
    }
  }
}

export function hasSessionVaultPassphrase(workspaceUserId: string): boolean {
  const key = workspaceUserId || 'default';
  return Boolean(sessionPassphraseByUser.get(key));
}

async function deriveAesKeyFromPassphrase(
  passphrase: string,
  salt: Uint8Array,
  iterations = PBKDF2_ITERATIONS
): Promise<CryptoKey> {
  const webCrypto = getWebCrypto();
  if (!webCrypto?.subtle) {
    throw new Error('Browser tidak mendukung WebCrypto AES-GCM.');
  }
  const passBytes = new TextEncoder().encode(passphrase);
  const keyMaterial = await webCrypto.subtle.importKey(
    'raw',
    passBytes,
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  return await webCrypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt.buffer as ArrayBuffer,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function getOrCreateAesKey(): Promise<CryptoKey | null> {
  const webCrypto = getWebCrypto();
  const store = getLocalStorageSafe();
  if (!webCrypto?.subtle || !store) {
    return null;
  }
  try {
    const existingB64 = store.getItem(VAULT_KEY_STORAGE);
    if (existingB64) {
      const rawBytes = fromBase64(existingB64);
      if (rawBytes.byteLength === 32) {
        return await webCrypto.subtle.importKey(
          'raw',
          rawBytes.buffer as ArrayBuffer,
          { name: 'AES-GCM', length: 256 },
          false,
          ['encrypt', 'decrypt']
        );
      }
    }
    const keyBytes = new Uint8Array(32);
    webCrypto.getRandomValues(keyBytes);
    store.setItem(VAULT_KEY_STORAGE, toBase64(keyBytes));
    return await webCrypto.subtle.importKey(
      'raw',
      keyBytes.buffer as ArrayBuffer,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  } catch {
    return null;
  }
}

export function readOfflineVaultMetadata(workspaceUserId: string): OfflineVaultMetadata {
  const uid = workspaceUserId || 'default';
  const store = getLocalStorageSafe();
  const kdfModeSaved = Boolean(store && store.getItem(getKdfModeStorageKey(uid)) === 'PBKDF2');
  const sessionPass = sessionPassphraseByUser.get(uid);

  const empty: OfflineVaultMetadata = {
    version: 2,
    workspaceUserId: uid,
    lastSyncedAt: null,
    encrypted: false,
    algorithm: 'AES-GCM-256',
    keyDerivation: kdfModeSaved ? 'PBKDF2' : 'DEVICE_KEY',
    passphraseProtected: kdfModeSaved,
    awaitingPassphraseUnlock: Boolean(kdfModeSaved && !sessionPass),
    portfolioCount: 0,
    transactionCount: 0,
    watchlistCount: 0,
    thesisCount: 0,
    payloadBytes: 0,
    checksum: '00000000',
  };
  if (!store) return empty;
  try {
    const raw = store.getItem(getVaultStorageKey(uid));
    if (!raw) return empty;
    const env = JSON.parse(raw) as EncryptedVaultEnvelope;
    const derivation: VaultKeyDerivation = !env.encrypted
      ? 'NONE'
      : env.keyDerivation === 'PBKDF2'
        ? 'PBKDF2'
        : 'DEVICE_KEY';
    const isPbkdf2 = derivation === 'PBKDF2' || kdfModeSaved;
    return {
      version: env.version ?? 2,
      workspaceUserId: env.workspaceUserId ?? uid,
      lastSyncedAt: env.lastSyncedAt ?? null,
      encrypted: Boolean(env.encrypted),
      algorithm: env.algorithm ?? 'AES-GCM-256',
      keyDerivation: derivation,
      passphraseProtected: isPbkdf2,
      awaitingPassphraseUnlock: Boolean(derivation === 'PBKDF2' && !sessionPass),
      portfolioCount: Number(env.portfolioCount ?? 0),
      transactionCount: Number(env.transactionCount ?? 0),
      watchlistCount: Number(env.watchlistCount ?? 0),
      thesisCount: Number(env.thesisCount ?? 0),
      payloadBytes: Number(env.payloadBytes ?? 0),
      checksum: String(env.checksum ?? '00000000'),
    };
  } catch {
    return empty;
  }
}

export async function saveEncryptedOfflineVault(
  workspaceUserId: string,
  snapshot: Omit<OfflinePortfolioSnapshot, 'version' | 'workspaceUserId' | 'savedAt'>
): Promise<OfflineVaultMetadata> {
  const uid = workspaceUserId || 'default';
  const existingMeta = readOfflineVaultMetadata(uid);
  const sessionPassphrase = sessionPassphraseByUser.get(uid);

  // Never overwrite a PBKDF2 passphrase-protected local vault with an unprotected key if session is locked
  if (existingMeta.awaitingPassphraseUnlock && !sessionPassphrase) {
    return existingMeta;
  }

  const now = new Date().toISOString();
  const fullSnapshot: OfflinePortfolioSnapshot = {
    version: 2,
    workspaceUserId: uid,
    savedAt: now,
    ...snapshot,
  };
  const jsonText = JSON.stringify(fullSnapshot);
  const plainBytes = new TextEncoder().encode(jsonText);

  const transactionCount = Array.isArray(snapshot.portfolios)
    ? snapshot.portfolios.reduce<number>((acc, p) => {
        const txs = (p as { transactions?: unknown[] } | null)?.transactions;
        return acc + (Array.isArray(txs) ? txs.length : 0);
      }, 0)
    : 0;

  let ivBase64 = '';
  let ciphertextBase64 = '';
  let algorithm: 'AES-GCM-256' | 'LOCAL_ENCODING' = 'LOCAL_ENCODING';
  let keyDerivation: 'PBKDF2' | 'DEVICE_KEY' | undefined = undefined;
  let saltBase64: string | undefined = undefined;
  let kdfIterations: number | undefined = undefined;
  let encrypted = false;

  const webCrypto = getWebCrypto();
  if (webCrypto?.subtle) {
    const iv = new Uint8Array(12);
    webCrypto.getRandomValues(iv);

    let aesKey: CryptoKey | null = null;
    if (sessionPassphrase) {
      const salt = new Uint8Array(16);
      webCrypto.getRandomValues(salt);
      aesKey = await deriveAesKeyFromPassphrase(sessionPassphrase, salt, PBKDF2_ITERATIONS);
      keyDerivation = 'PBKDF2';
      saltBase64 = toBase64(salt);
      kdfIterations = PBKDF2_ITERATIONS;
    } else {
      aesKey = await getOrCreateAesKey();
      keyDerivation = 'DEVICE_KEY';
    }

    if (aesKey) {
      const cipherBuf = await webCrypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        aesKey,
        plainBytes.buffer as ArrayBuffer
      );
      ivBase64 = toBase64(iv);
      ciphertextBase64 = toBase64(new Uint8Array(cipherBuf));
      algorithm = 'AES-GCM-256';
      encrypted = true;
    }
  }

  if (!encrypted) {
    ciphertextBase64 = toBase64(plainBytes);
    algorithm = 'LOCAL_ENCODING';
    keyDerivation = undefined;
  }

  const envelope: EncryptedVaultEnvelope = {
    version: 2,
    workspaceUserId: uid,
    lastSyncedAt: now,
    encrypted,
    algorithm,
    ...(keyDerivation ? { keyDerivation } : {}),
    ...(saltBase64 ? { saltBase64, kdfIterations } : {}),
    ivBase64,
    ciphertextBase64,
    checksum: fnvChecksum(jsonText),
    portfolioCount: Array.isArray(snapshot.portfolios) ? snapshot.portfolios.length : 0,
    transactionCount,
    watchlistCount: Array.isArray(snapshot.watchlists) ? snapshot.watchlists.length : 0,
    thesisCount: Array.isArray(snapshot.theses) ? snapshot.theses.length : 0,
    payloadBytes: ciphertextBase64.length,
  };

  const store = getLocalStorageSafe();
  if (store) {
    store.setItem(getVaultStorageKey(uid), JSON.stringify(envelope));
  }

  return {
    version: envelope.version,
    workspaceUserId: envelope.workspaceUserId,
    lastSyncedAt: envelope.lastSyncedAt,
    encrypted: envelope.encrypted,
    algorithm: envelope.algorithm,
    keyDerivation: !envelope.encrypted ? 'NONE' : envelope.keyDerivation ?? 'DEVICE_KEY',
    passphraseProtected: envelope.keyDerivation === 'PBKDF2',
    awaitingPassphraseUnlock: false,
    portfolioCount: envelope.portfolioCount,
    transactionCount: envelope.transactionCount,
    watchlistCount: envelope.watchlistCount,
    thesisCount: envelope.thesisCount,
    payloadBytes: envelope.payloadBytes,
    checksum: envelope.checksum,
  };
}

export function parseVaultEnvelopeInspection(rawJson: string): VaultBackupInspection {
  try {
    const env = JSON.parse(rawJson) as Partial<EncryptedVaultEnvelope>;
    if (!env || typeof env !== 'object' || !env.ciphertextBase64) {
      return {
        valid: false,
        workspaceUserId: 'default',
        lastSyncedAt: null,
        encrypted: false,
        algorithm: 'LOCAL_ENCODING',
        keyDerivation: 'NONE',
        portfolioCount: 0,
        transactionCount: 0,
        watchlistCount: 0,
        thesisCount: 0,
        checksum: '00000000',
      };
    }
    const encrypted = Boolean(env.encrypted);
    const keyDerivation: VaultKeyDerivation = !encrypted
      ? 'NONE'
      : env.keyDerivation === 'PBKDF2'
        ? 'PBKDF2'
        : 'DEVICE_KEY';
    return {
      valid: true,
      workspaceUserId: String(env.workspaceUserId ?? 'default'),
      lastSyncedAt: env.lastSyncedAt ?? null,
      encrypted,
      algorithm: env.algorithm === 'AES-GCM-256' ? 'AES-GCM-256' : 'LOCAL_ENCODING',
      keyDerivation,
      portfolioCount: Number(env.portfolioCount ?? 0),
      transactionCount: Number(env.transactionCount ?? 0),
      watchlistCount: Number(env.watchlistCount ?? 0),
      thesisCount: Number(env.thesisCount ?? 0),
      checksum: String(env.checksum ?? '00000000'),
    };
  } catch {
    return {
      valid: false,
      workspaceUserId: 'default',
      lastSyncedAt: null,
      encrypted: false,
      algorithm: 'LOCAL_ENCODING',
      keyDerivation: 'NONE',
      portfolioCount: 0,
      transactionCount: 0,
      watchlistCount: 0,
      thesisCount: 0,
      checksum: '00000000',
    };
  }
}

export async function decryptOfflineVaultFile(
  rawJson: string,
  passphrase?: string
): Promise<OfflinePortfolioSnapshot> {
  let envelope: EncryptedVaultEnvelope;
  try {
    envelope = JSON.parse(rawJson) as EncryptedVaultEnvelope;
  } catch {
    throw new Error('Format file .wtvault.json tidak valid.');
  }

  if (!envelope || !envelope.ciphertextBase64) {
    throw new Error('File cadangan .wtvault.json tidak memiliki payload terenkripsi yang sah.');
  }

  let jsonText = '';
  if (envelope.algorithm === 'AES-GCM-256' && envelope.encrypted && envelope.ivBase64) {
    const webCrypto = getWebCrypto();
    if (!webCrypto?.subtle) {
      throw new Error('Browser tidak mendukung WebCrypto untuk mendekripsi vault.');
    }
    let aesKey: CryptoKey | null = null;
    if (envelope.keyDerivation === 'PBKDF2') {
      const cleanPass = passphrase?.trim() ?? '';
      if (!cleanPass) {
        throw new Error('File vault ini dilindungi kata sandi. Masukkan kata sandi vault untuk memulihkan data.');
      }
      if (!envelope.saltBase64) {
        throw new Error('Metadata salt PBKDF2 tidak ditemukan pada file vault.');
      }
      const salt = fromBase64(envelope.saltBase64);
      aesKey = await deriveAesKeyFromPassphrase(
        cleanPass,
        salt,
        envelope.kdfIterations || PBKDF2_ITERATIONS
      );
    } else {
      aesKey = await getOrCreateAesKey();
    }

    if (!aesKey) {
      throw new Error('Kunci dekripsi perangkat tidak tersedia.');
    }

    try {
      const iv = fromBase64(envelope.ivBase64);
      const cipherBytes = fromBase64(envelope.ciphertextBase64);
      const plainBuf = await webCrypto.subtle.decrypt(
        { name: 'AES-GCM', iv: iv.buffer as ArrayBuffer },
        aesKey,
        cipherBytes.buffer as ArrayBuffer
      );
      jsonText = new TextDecoder().decode(plainBuf);
    } catch {
      throw new Error(
        envelope.keyDerivation === 'PBKDF2'
          ? 'Kata sandi vault salah atau file cadangan telah dimodifikasi.'
          : 'File vault terenkripsi milik perangkat/kunci lain dan tidak dapat didekripsi di browser ini.'
      );
    }
  } else {
    const plainBytes = fromBase64(envelope.ciphertextBase64);
    jsonText = new TextDecoder().decode(plainBytes);
  }

  if (envelope.checksum && fnvChecksum(jsonText) !== envelope.checksum) {
    throw new Error('Checksum integritas file .wtvault.json tidak cocok.');
  }

  const parsed = JSON.parse(jsonText) as OfflinePortfolioSnapshot;
  if (!parsed || !Array.isArray(parsed.portfolios)) {
    throw new Error('Struktur snapshot portofolio di dalam file vault tidak valid.');
  }
  return parsed;
}

export async function verifyStoredVaultPassphrase(
  workspaceUserId: string,
  passphrase: string
): Promise<boolean> {
  const store = getLocalStorageSafe();
  if (!store) return false;
  const uid = workspaceUserId || 'default';
  const raw = store.getItem(getVaultStorageKey(uid));
  if (!raw) {
    setSessionVaultPassphrase(uid, passphrase);
    return true;
  }
  try {
    const env = JSON.parse(raw) as EncryptedVaultEnvelope;
    if (env.keyDerivation !== 'PBKDF2') {
      setSessionVaultPassphrase(uid, passphrase);
      return true;
    }
    await decryptOfflineVaultFile(raw, passphrase);
    setSessionVaultPassphrase(uid, passphrase);
    return true;
  } catch {
    return false;
  }
}

export async function loadEncryptedOfflineVault(
  workspaceUserId: string,
  passphraseOverride?: string
): Promise<{ snapshot: OfflinePortfolioSnapshot | null; metadata: OfflineVaultMetadata }> {
  const uid = workspaceUserId || 'default';
  const metadata = readOfflineVaultMetadata(uid);
  const store = getLocalStorageSafe();
  if (!store) {
    return { snapshot: null, metadata };
  }
  try {
    const raw = store.getItem(getVaultStorageKey(uid));
    if (!raw) return { snapshot: null, metadata };
    const pass = passphraseOverride ?? sessionPassphraseByUser.get(uid);
    const snapshot = await decryptOfflineVaultFile(raw, pass);
    return { snapshot, metadata };
  } catch {
    return { snapshot: null, metadata };
  }
}

export function exportEncryptedVaultEnvelope(workspaceUserId: string): string | null {
  const store = getLocalStorageSafe();
  if (!store) return null;
  return store.getItem(getVaultStorageKey(workspaceUserId || 'default'));
}
