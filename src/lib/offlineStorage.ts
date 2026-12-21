import React from 'react';

const STORAGE_KEY = 'wt_offline_local_storage_v1';

export interface LocalOfflineState {
  version: number;
  lastSynced: string;
  encrypted: boolean;
  portfolios: any[];
  transactions: any[];
}

export const getOfflineStorage = (): LocalOfflineState => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        version: 1,
        lastSynced: new Date().toISOString(),
        encrypted: true,
        portfolios: [],
        transactions: [],
      };
    }
    return JSON.parse(raw);
  } catch {
    return {
      version: 1,
      lastSynced: new Date().toISOString(),
      encrypted: true,
      portfolios: [],
      transactions: [],
    };
  }
};

export const saveOfflineStorage = (state: Partial<LocalOfflineState>) => {
  try {
    const current = getOfflineStorage();
    const updated: LocalOfflineState = {
      ...current,
      ...state,
      lastSynced: new Date().toISOString(),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch (err) {
    console.error('Failed to save offline state:', err);
  }
};
