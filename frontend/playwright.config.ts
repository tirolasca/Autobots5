import { defineConfig, devices } from '@playwright/test'

/**
 * E2E com API SIMULADA (page.route): valida a interface, a navegação e as regras de acesso do
 * front-end. Não substitui testes contra o backend real (cobertos pelos testes do backend e do CI).
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: 'http://localhost:4173', trace: 'retain-on-failure' },
  // PW_CHROMIUM_PATH: opcional, para ambientes com um Chromium já instalado (no CI usa o baixado).
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], launchOptions: process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {} },
    },
  ],
  webServer: {
    command: 'npm run build && npx vite preview --port 4173 --strictPort',
    env: { VITE_API_URL: '/api' },
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
})
