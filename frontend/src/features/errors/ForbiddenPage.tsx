import { ShieldAlert } from 'lucide-react'
import { Link } from 'react-router'
import { Button, EmptyState } from '@/components/ui'

export default function ForbiddenPage() {
  return (
    <EmptyState
      className="py-24"
      icon={<ShieldAlert className="size-5 text-warning" />}
      title="Acesso restrito"
      description="Seu perfil não tem permissão para acessar esta área. Fale com um administrador se precisar dela."
      action={
        <Link to="/">
          <Button variant="primary">Voltar ao dashboard</Button>
        </Link>
      }
    />
  )
}
