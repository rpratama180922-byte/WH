import test, { after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  saveEncryptedOfflineVault,
  loadEncryptedOfflineVault,
  readOfflineVaultMetadata,
  parseVaultEnvelopeInspection,
  exportEncryptedVaultEnvelope,
  decryptOfflineVaultFile,
  setSessionVaultPassphrase,
  hasSessionVaultPassphrase,
  verifyStoredVaultPassphrase,
} from './offlineStorage.ts';

class MemoryStorage implements Storage {
  private map = new Map<string, string>();

  get length(): number {
    return this.map.size;
  }

  clear(): void {
    this.map.clear();
  }

  getItem(key: string): string | null {
    return this.map.has(key) ? this.map.get(key)! : null;
  }

  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }

  removeItem(key: string): void {
    this.map.delete(key);
  }

  setItem(key: string, value: string): void {
    this.map.set(key, String(value));
  }
}

const g = globalThis as unknown as { localStorage?: Storage };
const originalLocalStorage = g.localStorage;
const memoryStorage = new MemoryStorage();
g.localStorage = memoryStorage;

after(() => {
  if (originalLocalStorage) {
    g.localStorage = originalLocalStorage;
  } else {
    delete g.localStorage;
  }
});

beforeEach(() => {
  memoryStorage.clear();
  setSessionVaultPassphrase('vault-user-1', null);
  setSessionVaultPassphrase('vault-user-2', null);
});

test('Offline Vault encrypts and decrypts portfolio snapshot using DEVICE_KEY AES-GCM-256', async () => {
  const snapshotInput = {
    activePortfolioId: 'port-core-1',
    portfolios: [
      {
        id: 'port-core-1',
        name: 'Core Dividend IDX',
        transactions: [{ id: 'tx-1', symbol: 'BBCA', txType: 'BUY', units: 500, price: 9500 }],
      },
    ],
    watchlists: [{ id: 'wl-1', name: 'Bank Besar', items: [{ symbol: 'BMRI' }] }],
    alerts: [{ id: 'al-1', symbol: 'BBCA', threshold: 9000 }],
    theses: [{ id: 'th-1', symbol: 'BBCA', title: 'Kualitas Kredit Konsisten' }],
    notes: [],
  };

  const meta = await saveEncryptedOfflineVault('vault-user-1', snapshotInput);
  assert.equal(meta.encrypted, true);
  assert.equal(meta.algorithm, 'AES-GCM-256');
  assert.equal(meta.keyDerivation, 'DEVICE_KEY');
  assert.equal(meta.passphraseProtected, false);
  assert.equal(meta.awaitingPassphraseUnlock, false);
  assert.equal(meta.portfolioCount, 1);
  assert.equal(meta.transactionCount, 1);
  assert.equal(meta.watchlistCount, 1);
  assert.equal(meta.thesisCount, 1);

  const rawEnvelope = exportEncryptedVaultEnvelope('vault-user-1');
  assert.ok(rawEnvelope);
  const inspected = parseVaultEnvelopeInspection(rawEnvelope);
  assert.equal(inspected.valid, true);
  assert.equal(inspected.algorithm, 'AES-GCM-256');
  assert.equal(inspected.keyDerivation, 'DEVICE_KEY');
  assert.equal(inspected.checksum, meta.checksum);

  // Confirm ciphertext does not contain plaintext symbol directly
  assert.equal(rawEnvelope.includes('Core Dividend IDX'), false);

  const loaded = await loadEncryptedOfflineVault('vault-user-1');
  assert.ok(loaded.snapshot);
  assert.equal(loaded.snapshot.activePortfolioId, 'port-core-1');
  assert.equal(loaded.snapshot.workspaceUserId, 'vault-user-1');
  assert.equal(loaded.snapshot.portfolios.length, 1);
  assert.equal(loaded.metadata.checksum, meta.checksum);
});

test('Offline Vault enforces PBKDF2 passphrase lock, refuses overwrite while locked, and rejects wrong passphrases', async () => {
  const secretPass = 'WealthRio-Rahasia-2026!';
  setSessionVaultPassphrase('vault-user-2', secretPass);
  assert.equal(hasSessionVaultPassphrase('vault-user-2'), true);

  const savedMeta = await saveEncryptedOfflineVault('vault-user-2', {
    activePortfolioId: 'port-alpha',
    portfolios: [
      {
        id: 'port-alpha',
        name: 'Alpha Growth',
        transactions: [{ id: 't1', symbol: 'TLKM', txType: 'BUY', units: 1000, price: 3200 }],
      },
    ],
    watchlists: [],
    alerts: [],
    theses: [],
    notes: [{ id: 'n1', text: 'Catatan Rahasia' }],
  });

  assert.equal(savedMeta.encrypted, true);
  assert.equal(savedMeta.keyDerivation, 'PBKDF2');
  assert.equal(savedMeta.passphraseProtected, true);
  assert.equal(savedMeta.awaitingPassphraseUnlock, false);

  const exportedFile = exportEncryptedVaultEnvelope('vault-user-2');
  assert.ok(exportedFile);
  const inspected = parseVaultEnvelopeInspection(exportedFile);
  assert.equal(inspected.valid, true);
  assert.equal(inspected.keyDerivation, 'PBKDF2');

  // Simulate page reload: session passphrase cleared, KDF flag remains in storage
  setSessionVaultPassphrase('vault-user-2', null);
  // Restore KDF mode marker as after a fresh reload (setSessionVaultPassphrase(null) removes mode marker only when disabling)
  memoryStorage.setItem('wt_offline_vault_kdf_v1:vault-user-2', 'PBKDF2');

  const lockedMeta = readOfflineVaultMetadata('vault-user-2');
  assert.equal(lockedMeta.passphraseProtected, true);
  assert.equal(lockedMeta.awaitingPassphraseUnlock, true);

  // Attempting auto-save while locked must NOT overwrite existing PBKDF2 vault
  const blockedSave = await saveEncryptedOfflineVault('vault-user-2', {
    activePortfolioId: 'empty',
    portfolios: [],
    watchlists: [],
    alerts: [],
    theses: [],
    notes: [],
  });
  assert.equal(blockedSave.awaitingPassphraseUnlock, true);
  assert.equal(blockedSave.checksum, savedMeta.checksum);

  // Wrong passphrase must fail cleanly
  const wrongVerify = await verifyStoredVaultPassphrase('vault-user-2', 'salah-pass');
  assert.equal(wrongVerify, false);

  await assert.rejects(() => decryptOfflineVaultFile(exportedFile, ''), /kata sandi/i);
  await assert.rejects(() => decryptOfflineVaultFile(exportedFile, 'salah-pass'), /salah|dimodifikasi/i);

  // Correct passphrase unlocks and decrypts original snapshot
  const rightVerify = await verifyStoredVaultPassphrase('vault-user-2', secretPass);
  assert.equal(rightVerify, true);

  const unlocked = await loadEncryptedOfflineVault('vault-user-2');
  assert.ok(unlocked.snapshot);
  assert.equal(unlocked.snapshot.activePortfolioId, 'port-alpha');
  assert.equal((unlocked.snapshot.portfolios[0] as { name: string }).name, 'Alpha Growth');

  // Tampering with checksum must be caught even with right passphrase
  const parsedEnv = JSON.parse(exportedFile) as { checksum: string };
  parsedEnv.checksum = 'DEADBEEF';
  await assert.rejects(
    () => decryptOfflineVaultFile(JSON.stringify(parsedEnv), secretPass),
    /Checksum/i
  );
});
