import { expect, test } from '@playwright/test'
import { login, mockApi } from './mock'

test('rota protegida sem sessão redireciona ao login', async ({ page }) => {
  await mockApi(page)
  await page.goto('/empresas')
  await expect(page).toHaveURL(/\/login/)
  await expect(page.getByLabel('Usuário')).toBeVisible()
})

test('credenciais inválidas mostram erro e mantêm no login', async ({ page }) => {
  await mockApi(page)
  await page.goto('/login')
  await page.getByLabel('Usuário').fill('teste')
  await page.getByLabel('Senha', { exact: true }).fill('errada-errada')
  await page.getByRole('button', { name: /entrar/i }).click()
  await expect(page.getByText(/inválid/i).first()).toBeVisible()
  await expect(page).toHaveURL(/\/login/)
})

test('login válido leva à aplicação e o token não vai para o localStorage', async ({ page }) => {
  await mockApi(page)
  await login(page)
  await expect(page).not.toHaveURL(/\/login/)
  const local = await page.evaluate(() => JSON.stringify(Object.entries(localStorage)))
  expect(local).not.toContain('assinatura-de-teste')
})

test('administrador abre Empresas e vê o registro', async ({ page }) => {
  await mockApi(page)
  await login(page)
  await page.goto('/empresas')
  await expect(page.getByText('Oficina Alfa Ltda')).toBeVisible()
  await expect(page.getByRole('button', { name: /nova empresa/i })).toBeVisible()
})

test('vendedor não acessa Relatórios (rota protegida)', async ({ page }) => {
  await mockApi(page, ['VENDEDOR'])
  await login(page)
  await page.goto('/relatorios')
  await expect(page.getByText(/acesso restrito/i).first()).toBeVisible()
})
