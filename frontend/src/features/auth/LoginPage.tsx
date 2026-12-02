import { zodResolver } from '@hookform/resolvers/zod'
import { motion } from 'motion/react'
import { AlertCircle, Eye, EyeOff, Gauge, LockKeyhole, ShieldCheck, Workflow } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { z } from 'zod'
import { Button, Field, Input } from '@/components/ui'
import { LogoMark } from '@/components/layout/logo'
import { ApiStatusBadge } from '@/components/layout/api-status'
import { errorMessage } from '@/lib/api'
import { isApiConfigured } from '@/lib/env'
import { useAuth } from './auth'

const schema = z.object({
  nomeUsuario: z.string().trim().min(1, 'Informe o nome de usuário'),
  senha: z.string().min(1, 'Informe a senha'),
})
type FormValues = z.infer<typeof schema>

const features = [
  { icon: Gauge, title: 'Visão executiva em tempo real', text: 'Vendas, faturamento e operação calculados direto da API.' },
  { icon: ShieldCheck, title: 'Acesso por perfil', text: 'JWT com permissões para administrador, gerente, vendedor e cliente.' },
  { icon: Workflow, title: 'API explorável', text: 'Teste os endpoints REST/HATEOAS sem sair da plataforma.' },
]

export default function LoginPage() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [show, setShow] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const from = (location.state as { from?: string } | null)?.from ?? '/'
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  if (user) return <Navigate to={from} replace />

  const onSubmit = handleSubmit(async (values) => {
    setError(null)
    try {
      await login(values.nomeUsuario, values.senha)
      navigate(from, { replace: true })
    } catch (e) {
      setError(errorMessage(e))
      setAttempt((n) => n + 1)
    }
  })

  return (
    <div className="grid min-h-dvh bg-bg lg:grid-cols-[1.1fr_1fr]">
      <aside className="bg-grid relative hidden overflow-hidden border-r border-border lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div aria-hidden className="pointer-events-none absolute -left-24 -top-24 size-[28rem] animate-float rounded-full bg-primary/25 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-32 right-0 size-[26rem] animate-float-slow rounded-full bg-accent/20 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute left-1/3 top-1/2 size-60 animate-float rounded-full bg-chart-3/15 blur-3xl [animation-delay:-4s]" />
        <div className="relative flex items-center gap-3">
          <LogoMark className="size-10" />
          <span className="text-lg font-semibold tracking-tight">
            Autobots
          </span>
        </div>
        <div className="relative max-w-lg space-y-8">
          <div className="space-y-3">
            <h1 className="text-4xl font-semibold leading-[1.1] tracking-tight text-fg">
              Gestão automotiva <span className="text-gradient">sob controle</span>.
            </h1>
            <p className="text-base text-fg-muted">Clientes, veículos, estoque, serviços e vendas das suas lojas em uma única plataforma.</p>
          </div>
          <ul className="space-y-4">
            {features.map((f, i) => (
              <motion.li key={f.title} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 + i * 0.1 }} className="flex gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-surface/70 text-accent shadow-sm backdrop-blur transition-transform duration-300 hover:-rotate-6 hover:scale-110">
                  <f.icon className="size-[18px]" aria-hidden />
                </span>
                <div>
                  <p className="text-sm font-medium text-fg">{f.title}</p>
                  <p className="text-[13px] text-fg-muted">{f.text}</p>
                </div>
              </motion.li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-fg-subtle">Autobots · automanager</p>
      </aside>

      <main className="flex items-center justify-center p-6">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }} className="bg-aurora w-full max-w-sm space-y-6 rounded-2xl border border-border bg-surface/60 p-7 shadow-md backdrop-blur-sm">
          <div className="space-y-1.5">
            <div className="mb-4 flex items-center justify-between lg:hidden">
              <LogoMark className="size-9" />
              <ApiStatusBadge />
            </div>
            <h2 className="text-2xl font-semibold text-fg">Entrar</h2>
            <p className="text-sm text-fg-muted">Use suas credenciais para acessar a plataforma.</p>
          </div>

          {!isApiConfigured && (
            <div role="alert" className="flex gap-2 rounded-lg border border-warning/40 bg-warning-soft p-3 text-[13px] text-fg">
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-warning" />
              <p>
                A URL da API não foi configurada. Defina <code className="font-mono">VITE_API_URL</code> no build (ou <code className="font-mono">apiUrl</code> em <code className="font-mono">config.js</code>).
              </p>
            </div>
          )}

          <form onSubmit={onSubmit} noValidate className="space-y-4">
            <Field label="Usuário" error={errors.nomeUsuario?.message}>
              {(p) => <Input {...p} autoComplete="username" autoFocus placeholder="nome de usuário" {...register('nomeUsuario')} />}
            </Field>
            <Field label="Senha" error={errors.senha?.message}>
              {(p) => (
                <div className="relative">
                  <Input {...p} type={show ? 'text' : 'password'} autoComplete="current-password" placeholder="••••••••" className="pr-10" {...register('senha')} />
                  <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Ocultar senha' : 'Mostrar senha'} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-fg-subtle hover:text-fg">
                    {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              )}
            </Field>

            {error && (
              <div key={attempt} role="alert" className="flex animate-shake gap-2 rounded-lg border border-danger/40 bg-danger-soft p-3 text-[13px] text-fg">
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-danger" />
                <p>{error}</p>
              </div>
            )}

            <Button type="submit" variant="primary" size="lg" className="w-full justify-center" loading={isSubmitting} icon={<LockKeyhole className="size-4" />}>
              Entrar
            </Button>
          </form>
        </motion.div>
      </main>
    </div>
  )
}
