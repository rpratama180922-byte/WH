import { useEffect, useRef, useState } from 'react';
import { useTerminal } from '../../context/TerminalContext.tsx';
import { clearCachedDriveAccessToken, getCachedDriveAccessToken } from '../../lib/firebase.ts';
import {
  readGoogleSheetsAutoSyncConfig,
  SHEETS_AUTOSYNC_UPDATED_EVENT,
  writeGoogleSheetsAutoSyncConfig,
  type GoogleSheetsAutoSyncConfig,
} from '../../lib/googleSheetsAutoSync.ts';
import {
  SheetsAuthExpiredError,
  parsePortfolioTransactionsFromSheetRows,
  readGoogleSheetRowsForImport,
  syncAllPortfolioTabsToSheet,
} from '../../lib/googleSheetsSync.ts';

export function GoogleSheetsAutoSyncRunner() {
  const { activePortfolio, addTransaction, notify } = useTerminal();
  const [config, setConfig] = useState<GoogleSheetsAutoSyncConfig>(() => readGoogleSheetsAutoSyncConfig());
  const runningRef = useRef(false);

  useEffect(() => {
    const syncConfig = () => setConfig(readGoogleSheetsAutoSyncConfig());
    window.addEventListener(SHEETS_AUTOSYNC_UPDATED_EVENT, syncConfig);
    window.addEventListener('storage', syncConfig);
    return () => {
      window.removeEventListener(SHEETS_AUTOSYNC_UPDATED_EVENT, syncConfig);
      window.removeEventListener('storage', syncConfig);
    };
  }, []);

  useEffect(() => {
    if (!config.enabled || !config.spreadsheetId || !activePortfolio) return;

    const executeCycle = async () => {
      if (runningRef.current) return;
      const token = getCachedDriveAccessToken();
      if (!token) return;

      runningRef.current = true;
      try {
        let importedCount = 0;
        if (config.direction === 'TWO_WAY' && config.pullTabTitle) {
          const rows = await readGoogleSheetRowsForImport(
            token,
            config.spreadsheetId,
            config.pullTabTitle
          );
          const parsed = parsePortfolioTransactionsFromSheetRows(rows, activePortfolio.transactions);
          for (const tx of parsed.newTransactions) {
            await addTransaction({
              portfolioId: activePortfolio.id,
              symbol: tx.symbol,
              txType: tx.txType,
              txDate: tx.txDate,
              units: tx.units,
              price: tx.price,
              feeAmount: tx.feeAmount,
              taxAmount: tx.taxAmount,
              notes: tx.notes,
            });
            importedCount++;
          }
        }

        const pushRes = await syncAllPortfolioTabsToSheet(token, config.spreadsheetId, activePortfolio);
        writeGoogleSheetsAutoSyncConfig({
          lastSyncedAt: new Date().toISOString(),
          lastPullImportedCount: importedCount,
          lastUpdatedCells: pushRes.updatedCells,
          lastError: null,
        });
        if (importedCount > 0) {
          notify('success', `Sinkronisasi Google Sheets otomatis menarik ${importedCount} transaksi baru.`);
        }
      } catch (err) {
        if (err instanceof SheetsAuthExpiredError) {
          clearCachedDriveAccessToken();
        }
        writeGoogleSheetsAutoSyncConfig({
          lastError: err instanceof Error ? err.message : 'Gagal sinkronisasi terjadwal.',
        });
      } finally {
        runningRef.current = false;
      }
    };

    const intervalMs = Math.max(5, config.intervalMinutes) * 60_000;
    const timer = window.setInterval(() => {
      void executeCycle();
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [config.enabled, config.intervalMinutes, config.direction, config.spreadsheetId, config.pullTabTitle, activePortfolio, addTransaction, notify]);

  return null;
}
