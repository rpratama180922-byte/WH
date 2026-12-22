# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: wealthrio.spec.ts >> WealthRio End-to-End Browser Verification >> Market & Dividends: Morning Briefing, Economic Calendar portfolio impacts & automatic Dividend Cum-Date alerts
- Location: e2e/wealthrio.spec.ts:61:3

# Error details

```
Error: expect(locator).toBeHidden() failed

Locator:  getByTestId('pin-initial-setup-screen')
Expected: hidden
Received: visible
Timeout:  15000ms

Call log:
  - Expect "toBeHidden" getByTestId('pin-initial-setup-screen') with timeout 15000ms
  - waiting for getByTestId('pin-initial-setup-screen')
    33 × locator resolved to <div data-testid="pin-initial-setup-screen" class="min-h-screen bg-[var(--wt-bg)] text-[var(--wt-text)] flex items-center justify-center p-4 sm:p-6">…</div>
       - unexpected value "visible"

```

```yaml
- text: WM
- heading "Pengaturan Awal Wealth Management" [level=1]
- paragraph: Atur PIN keamanan untuk melindungi data portofolio Anda · Created by Rio Pratama
- button "Ubah tema tampilan": Morning Horizon
- alert: PIN lama yang Anda masukkan belum sesuai.
- heading "Keamanan PIN Masuk Aplikasi" [level=2]
- paragraph: PIN disimpan dalam bentuk hash terenkripsi di komputer Anda sehingga portofolio, transaksi, dan catatan riset tetap pribadi setiap kali aplikasi dibuka.
- text: Buat PIN Baru (4 sampai 6 digit angka)
- textbox "Buat PIN Baru (4 sampai 6 digit angka)" [required]:
  - /placeholder: Contoh 123456
  - text: "123456"
- text: Konfirmasi PIN Baru
- textbox "Konfirmasi PIN Baru" [required]:
  - /placeholder: Ulangi PIN yang sama
  - text: "123456"
- text: Petunjuk PIN (Opsional)
- textbox "Petunjuk PIN (Opsional)":
  - /placeholder: Pengingat singkat Anda
- text: Kunci Otomatis
- combobox "Kunci Otomatis":
  - option "Saat Aplikasi Dibuka" [selected]
  - option "Otomatis 5 Menit Diam"
  - option "Otomatis 15 Menit Diam"
  - option "Otomatis 30 Menit Diam"
- heading "Mesin AI Aktif dan Siap Pakai" [level=2]
- paragraph: Wealth Management tidak lagi bergantung pada satu vendor AI. Anda langsung mendapatkan mesin AI finansial bawaan yang aktif otomatis dan juga bisa menghubungkan Groq, DeepSeek, OpenRouter, atau Ollama lokal kapan saja di menu Pengaturan.
- text: Pilih Mesin AI Awal
- combobox "Pilih Mesin AI Awal":
  - option "WealthRio Quant AI (Aktif Otomatis)" [selected]
  - option "Pollinations Cloud AI (Gratis Tanpa API Key)"
  - option "Ollama Lokal di Komputer Anda"
- text: Siap Digunakan Online maupun Offline
- paragraph: Anda dapat mengubah PIN, mengganti mesin AI dengan kunci API pribadi, serta melakukan tes jaringan kapan saja melalui menu Pengaturan.
- text: PIN dapat diubah kapan saja di halaman Pengaturan
- button "Simpan PIN dan Masuk Aplikasi"
```

# Test source

```ts
  1   | import { test, expect, type Page } from '@playwright/test';
  2   | 
  3   | const E2E_PIN = '123456';
  4   | 
  5   | async function ensureAppUnlocked(page: Page) {
  6   |   const setupScreen = page.getByTestId('pin-initial-setup-screen');
  7   |   const lockScreen = page.getByTestId('pin-lock-screen');
  8   |   const shellMain = page.locator('main').first();
  9   | 
  10  |   await expect(setupScreen.or(lockScreen).or(shellMain)).toBeVisible({ timeout: 20_000 });
  11  | 
  12  |   if (await setupScreen.isVisible().catch(() => false)) {
  13  |     await page.getByTestId('setup-pin-input').fill(E2E_PIN);
  14  |     await page.getByTestId('setup-pin-confirm').fill(E2E_PIN);
  15  |     await page.getByRole('button', { name: /Simpan PIN dan Masuk Aplikasi/i }).click();
> 16  |     await expect(setupScreen).toBeHidden({ timeout: 15_000 });
      |                               ^ Error: expect(locator).toBeHidden() failed
  17  |     return;
  18  |   }
  19  | 
  20  |   if (await lockScreen.isVisible().catch(() => false)) {
  21  |     for (const digit of E2E_PIN) {
  22  |       await page.getByTestId(`pin-key-${digit}`).click();
  23  |     }
  24  |     await expect(lockScreen).toBeHidden({ timeout: 15_000 });
  25  |   }
  26  | }
  27  | 
  28  | test.describe('WealthRio End-to-End Browser Verification', () => {
  29  |   test('Portfolio Office: IHSG benchmark comparison, Rebalancing Tax Estimator, Encrypted Vault, and Two-Way Google Sheets Auto-Sync Modal', async ({
  30  |     page,
  31  |   }) => {
  32  |     const pageErrors: string[] = [];
  33  |     page.on('pageerror', (err) => pageErrors.push(err.message));
  34  | 
  35  |     await page.goto('/portfolio-office', { waitUntil: 'domcontentloaded' });
  36  |     await ensureAppUnlocked(page);
  37  | 
  38  |     await expect(page.getByTestId('portfolio-offline-vault-badge')).toBeVisible();
  39  |     await expect(page.getByTestId('portfolio-benchmark-comparison-panel')).toBeVisible();
  40  |     await expect(page.getByTestId('rebalancing-tax-estimator-card')).toBeVisible();
  41  | 
  42  |     // Open Google Sheets Sync Modal and inspect Two-Way Auto-Sync schedule UI
  43  |     await page.getByRole('button', { name: /Ekspor Sheets/i }).click();
  44  |     const modal = page.getByTestId('google-sheets-sync-modal');
  45  |     await expect(modal).toBeVisible();
  46  |     await expect(page.getByTestId('google-sheets-signin-button')).toBeVisible();
  47  | 
  48  |     const autoSyncPanel = page.getByTestId('google-sheets-autosync-panel');
  49  |     await expect(autoSyncPanel).toBeVisible();
  50  |     const toggle = page.getByTestId('sheets-autosync-toggle');
  51  |     await expect(toggle).not.toBeChecked();
  52  |     await toggle.check();
  53  |     await expect(toggle).toBeChecked();
  54  |     await toggle.uncheck();
  55  | 
  56  |     await page.getByRole('button', { name: /Tutup modal ekspor Google Sheets/i }).click();
  57  |     await expect(modal).toBeHidden();
  58  |     expect(pageErrors).toEqual([]);
  59  |   });
  60  | 
  61  |   test('Market & Dividends: Morning Briefing, Economic Calendar portfolio impacts & automatic Dividend Cum-Date alerts', async ({
  62  |     page,
  63  |   }) => {
  64  |     const pageErrors: string[] = [];
  65  |     page.on('pageerror', (err) => pageErrors.push(err.message));
  66  | 
  67  |     await page.goto('/market-opportunity', { waitUntil: 'domcontentloaded' });
  68  |     await ensureAppUnlocked(page);
  69  | 
  70  |     const briefing = page.getByTestId('morning-market-briefing');
  71  |     await expect(briefing).toBeVisible();
  72  |     await page.getByTestId('morning-briefing-notify-btn').click();
  73  |     await expect(page.getByText(/Ringkasan pasar pagi dan peringatan dividen dikirim/i).first()).toBeVisible();
  74  | 
  75  |     // Economic Calendar lives inside the executive dashboard (/portfolio-office -> DashboardPage)
  76  |     await page.goto('/portfolio-office', { waitUntil: 'domcontentloaded' });
  77  |     await ensureAppUnlocked(page);
  78  |     const calendar = page.getByTestId('economic-calendar');
  79  |     await calendar.scrollIntoViewIfNeeded();
  80  |     await expect(calendar).toBeVisible();
  81  |     await expect(page.getByTestId('calendar-portfolio-impact')).toBeVisible();
  82  | 
  83  |     // Push a macro agenda reminder to notification center
  84  |     await page.getByTestId('calendar-reminder-btn').click();
  85  |     await expect(page.getByText(/ditambahkan ke Pusat Notifikasi/i).first()).toBeVisible();
  86  | 
  87  |     // Toggle "Terdampak Portofolio" filter cleanly
  88  |     const portfolioFilterBtn = page.getByTestId('calendar-portfolio-filter-btn');
  89  |     await portfolioFilterBtn.click();
  90  |     await expect(portfolioFilterBtn).toHaveAttribute('aria-pressed', 'true');
  91  |     await portfolioFilterBtn.click();
  92  | 
  93  |     // Navigate to Dividends page and verify automatic Cum-Date/Ex-Date alerts panel
  94  |     await page.goto('/dividends', { waitUntil: 'domcontentloaded' });
  95  |     await ensureAppUnlocked(page);
  96  |     const divPanel = page.getByTestId('dividend-alerts-panel');
  97  |     await expect(divPanel).toBeVisible();
  98  |     await page.getByTestId('dividend-push-alerts-btn').click();
  99  |     await expect(page.getByText(/pengingat dividen dikirim ke Pusat Notifikasi/i).first()).toBeVisible();
  100 |     expect(pageErrors).toEqual([]);
  101 |   });
  102 | 
  103 |   test('Autonomous Trading: Order Simulator Ticket -> Human Approval Gate -> Simulated Fill -> Bracket Sweep & Reset', async ({
  104 |     page,
  105 |   }) => {
  106 |     const pageErrors: string[] = [];
  107 |     page.on('pageerror', (err) => pageErrors.push(err.message));
  108 | 
  109 |     await page.goto('/autonomous-trading/paper-approval', { waitUntil: 'domcontentloaded' });
  110 |     await ensureAppUnlocked(page);
  111 | 
  112 |     // Ensure clean starting paper account state
  113 |     await page.getByRole('button', { name: /Reset Akun Paper/i }).click();
  114 |     await expect(page.getByText(/berhasil direset ke modal mandat/i).first()).toBeVisible();
  115 | 
  116 |     const simPanel = page.getByTestId('paper-order-simulator');
```