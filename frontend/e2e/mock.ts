import type { Page, Route } from '@playwright/test'

export type Perfil = 'ADMINISTRADOR' | 'GERENTE' | 'VENDEDOR' | 'CLIENTE' | 'FORNECEDOR'

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url')
export const fakeJwt = (perfis: Perfil[]) => `${b64({ alg: 'HS256' })}.${b64({ sub: 'teste', perfis, exp: Math.floor(Date.now() / 1000) + 3600 })}.assinatura-de-teste`

const json = (route: Route, status: number, body: unknown) =>
  route.fulfill({ status, contentType: 'application/hal+json', body: JSON.stringify(body) })

/** Simula a API. Dados fictícios, usados só nos testes do front-end. */
export async function mockApi(page: Page, perfis: Perfil[] = ['ADMINISTRADOR']) {
  const usuario = { id: 1, nome: 'Pessoa de Teste', nomeUsuario: 'teste', perfis }
  await page.route('**/api/**', async (route) => {
    const req = route.request()
    const path = new URL(req.url()).pathname.replace(/^\/api/, '')
    if (path === '/login' && req.method() === 'POST') {
      const body = req.postDataJSON() as { nomeUsuario: string; senha: string }
      if (body.senha !== 'senha-correta-123') return json(route, 401, { message: 'Credenciais inválidas' })
      return json(route, 200, { token: fakeJwt(perfis), tipo: 'Bearer', expiraEmSegundos: 3600, usuario })
    }
    if (path === '/sistema/eu') return json(route, 200, usuario)
    if (path === '/actuator/health') return json(route, 200, { status: 'UP' })
    if (path === '/empresa/lista')
      return json(route, 200, { _embedded: { empresaList: [{ id: 1, razaoSocial: 'Oficina Alfa Ltda', nomeFantasia: 'Alfa Motors', telefones: [], cadastro: '2026-01-10T12:00:00Z' }] } })
    if (path === '/relatorio/resumo') return json(route, 500, { message: 'indisponível no mock' })
    return json(route, 404, { message: `sem mock para ${req.method()} ${path}` })
  })
}

export async function login(page: Page) {
  await page.goto('/login')
  await page.getByLabel('Usuário').fill('teste')
  await page.getByLabel('Senha', { exact: true }).fill('senha-correta-123')
  await page.getByRole('button', { name: /entrar/i }).click()
}
