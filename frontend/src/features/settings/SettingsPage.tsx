import { LogOut, Moon, Sun } from 'lucide-react'
import { Badge, Button, Card, CardHeader, PageHeader } from '@/components/ui'
import { useTheme } from '@/components/layout/theme'
import { useAuth } from '@/features/auth/auth'
import { useApiHealth } from '@/features/system/useApiHealth'
import { apiUrl, appVersion, isApiConfigured } from '@/lib/env'
import { formatDateTime } from '@/lib/format'
import { ROTULO_PERFIL } from '@/lib/permissions'

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 border-b border-border py-3 last:border-0 sm:grid-cols-[12rem_1fr] sm:items-center">
      <dt className="text-[13px] text-fg-muted">{label}</dt>
      <dd className="min-w-0 break-words text-sm">{children}</dd>
    </div>
  )
}

export default function SettingsPage() {
  const { user, logout, expiresAt } = useAuth()
  const { theme, setTheme } = useTheme()
  const { status, latencyMs } = useApiHealth()
  return (
    <>
      <PageHeader title="Configurações" description="Preferências desta sessão e informações da conexão." />
      <div className="grid max-w-3xl gap-4">
        <Card className="p-4">
          <CardHeader title="Aparência" description="A escolha fica salva neste navegador." />
          <div className="mt-3 flex gap-2" role="group" aria-label="Tema">
            <Button variant={theme === 'light' ? 'primary' : 'outline'} icon={<Sun className="size-4" />} aria-pressed={theme === 'light'} onClick={() => setTheme('light')}>Claro</Button>
            <Button variant={theme === 'dark' ? 'primary' : 'outline'} icon={<Moon className="size-4" />} aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')}>Escuro</Button>
          </div>
        </Card>
        <Card className="p-4">
          <CardHeader title="Sessão" />
          <dl className="mt-2">
            <Row label="Usuário">{user?.nome ?? user?.nomeUsuario}</Row>
            <Row label="Perfis"><span className="flex flex-wrap gap-1">{user?.perfis.map((p) => <Badge key={p} tone="primary">{ROTULO_PERFIL[p]}</Badge>)}</span></Row>
            <Row label="Expira em">{expiresAt ? formatDateTime(expiresAt) : '—'}</Row>
            <Row label="Armazenamento">Token somente em memória e sessionStorage; encerrado ao fechar a aba.</Row>
          </dl>
          <Button className="mt-3" variant="outline" icon={<LogOut className="size-4" />} onClick={logout}>Encerrar sessão</Button>
        </Card>
        <Card className="p-4">
          <CardHeader title="Conexão e versão" />
          <dl className="mt-2">
            <Row label="URL da API"><span className="font-mono text-[13px]">{isApiConfigured ? apiUrl : 'não configurada'}</span></Row>
            <Row label="Estado da API"><Badge tone={status === 'up' ? 'success' : status === 'down' ? 'danger' : 'warning'}>{status === 'up' ? `Operacional${latencyMs !== undefined ? ` (${latencyMs} ms)` : ''}` : status === 'down' ? 'Indisponível' : 'Verificando'}</Badge></Row>
            <Row label="Versão do front-end">{appVersion}</Row>
          </dl>
        </Card>
      </div>
    </>
  )
}
