import { test, expect, type Page } from '@playwright/test';

const E2E_PIN = '123456';

async function ensureAppUnlocked(page: Page) {
  const setupScreen = page.getByTestId('pin-initial-setup-screen');
  const lockScreen = page.getByTestId('pin-lock-screen');
  const shellMain = page.locator('main').first();

  await expect(setupScreen.or(lockScreen).or(shellMain)).toBeVisible({ timeout: 20_000 });

  if (await setupScreen.isVisible().catch(() => false)) {
    await page.getByTestId('setup-pin-input').fill(E2E_PIN);
    await page.getByTestId('setup-pin-confirm').fill(E2E_PIN);
    await page.getByRole('button', { name: /Simpan PIN dan Masuk Aplikasi/i }).click();
    await expect(setupScreen).toBeHidden({ timeout: 15_000 });
    return;
  }

  if (await lockScreen.isVisible().catch(() => false)) {
    for (const digit of E2E_PIN) {
      await page.getByTestId(`pin-key-${digit}`).click();
    }
    await expect(lockScreen).toBeHidden({ timeout: 15_000 });
  }
}

test.describe('WealthRio End-to-End Browser Verification', () => {
  test('Portfolio Office: IHSG benchmark comparison, Rebalancing Tax Estimator, Encrypted Vault, and Two-Way Google Sheets Auto-Sync Modal', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/portfolio-office', { waitUntil: 'domcontentloaded' });
    await ensureAppUnlocked(page);

    await expect(page.getByTestId('portfolio-offline-vault-badge')).toBeVisible();
    await expect(page.getByTestId('portfolio-benchmark-comparison-panel')).toBeVisible();
    await expect(page.getByTestId('rebalancing-tax-estimator-card')).toBeVisible();

    // Open Google Sheets Sync Modal and inspect Two-Way Auto-Sync schedule UI
    await page.getByRole('button', { name: /Ekspor Sheets/i }).click();
    const modal = page.getByTestId('google-sheets-sync-modal');
    await expect(modal).toBeVisible();
    await expect(page.getByTestId('google-sheets-signin-button')).toBeVisible();

    const autoSyncPanel = page.getByTestId('google-sheets-autosync-panel');
    await expect(autoSyncPanel).toBeVisible();
    const toggle = page.getByTestId('sheets-autosync-toggle');
    await expect(toggle).not.toBeChecked();
    await toggle.check();
    await expect(toggle).toBeChecked();
    await toggle.uncheck();

    await page.getByRole('button', { name: /Tutup modal ekspor Google Sheets/i }).click();
    await expect(modal).toBeHidden();
    expect(pageErrors).toEqual([]);
  });

  test('Market & Dividends: Morning Briefing, Economic Calendar portfolio impacts & automatic Dividend Cum-Date alerts', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/market-opportunity', { waitUntil: 'domcontentloaded' });
    await ensureAppUnlocked(page);

    const briefing = page.getByTestId('morning-market-briefing');
    await expect(briefing).toBeVisible();
    await page.getByTestId('morning-briefing-notify-btn').click();
    await expect(page.getByText(/Ringkasan pasar pagi dan peringatan dividen dikirim/i).first()).toBeVisible();

    // Economic Calendar lives inside the executive dashboard (/portfolio-office -> DashboardPage)
    await page.goto('/portfolio-office', { waitUntil: 'domcontentloaded' });
    await ensureAppUnlocked(page);
    const calendar = page.getByTestId('economic-calendar');
    await calendar.scrollIntoViewIfNeeded();
    await expect(calendar).toBeVisible();
    await expect(page.getByTestId('calendar-portfolio-impact')).toBeVisible();

    // Push a macro agenda reminder to notification center
    await page.getByTestId('calendar-reminder-btn').click();
    await expect(page.getByText(/ditambahkan ke Pusat Notifikasi/i).first()).toBeVisible();

    // Toggle "Terdampak Portofolio" filter cleanly
    const portfolioFilterBtn = page.getByTestId('calendar-portfolio-filter-btn');
    await portfolioFilterBtn.click();
    await expect(portfolioFilterBtn).toHaveAttribute('aria-pressed', 'true');
    await portfolioFilterBtn.click();

    // Navigate to Dividends page and verify automatic Cum-Date/Ex-Date alerts panel
    await page.goto('/dividends', { waitUntil: 'domcontentloaded' });
    await ensureAppUnlocked(page);
    const divPanel = page.getByTestId('dividend-alerts-panel');
    await expect(divPanel).toBeVisible();
    await page.getByTestId('dividend-push-alerts-btn').click();
    await expect(page.getByText(/pengingat dividen dikirim ke Pusat Notifikasi/i).first()).toBeVisible();
    expect(pageErrors).toEqual([]);
  });

  test('Autonomous Trading: Order Simulator Ticket -> Human Approval Gate -> Simulated Fill -> Bracket Sweep & Reset', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/autonomous-trading/paper-approval', { waitUntil: 'domcontentloaded' });
    await ensureAppUnlocked(page);

    // Ensure clean starting paper account state
    await page.getByRole('button', { name: /Reset Akun Paper/i }).click();
    await expect(page.getByText(/berhasil direset ke modal mandat/i).first()).toBeVisible();

    const simPanel = page.getByTestId('paper-order-simulator');
    await expect(simPanel).toBeVisible();

    await page.getByTestId('sim-ticker-input').fill('BBCA');
    await page.getByTestId('sim-lots-input').fill('5');
    await page.getByTestId('sim-submit-proposal-btn').click();

    const approvalPanel = page.getByTestId('human-approval-gate-panel');
    await expect(approvalPanel.getByText(/5 lot.*BBCA/i).first()).toBeVisible();

    // Approve & execute simulated fill
    await approvalPanel.getByRole('button', { name: /Setujui & Eksekusi Paper/i }).first().click();
    await expect(page.getByText(/disetujui dan dieksekusi pada akun Paper Trading/i).first()).toBeVisible();

    // Verify BBCA appears in Active Paper Positions and SL/TP trigger check works
    const positionsPanel = page.getByTestId('paper-positions-panel');
    await expect(positionsPanel.getByText('BBCA').first()).toBeVisible();
    await positionsPanel.getByRole('button', { name: /Cek Pemicu SL\/TP/i }).click();

    // Reset back cleanly after test
    await page.getByRole('button', { name: /Reset Akun Paper/i }).click();
    expect(pageErrors).toEqual([]);
  });

  test('Smart Money Lab: Portfolio Signal Bridge loads without runtime errors', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/smart-money-lab', { waitUntil: 'domcontentloaded' });
    await ensureAppUnlocked(page);
    await expect(page.getByText(/Aliran Dana Institusional|Smart Money/i).first()).toBeVisible();
    expect(pageErrors).toEqual([]);
  });
});
