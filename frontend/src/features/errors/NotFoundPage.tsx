import { Compass } from 'lucide-react'
import { Link } from 'react-router'
import { Button, EmptyState } from '@/components/ui'

export default function NotFoundPage() {
  return (
    <EmptyState
      className="py-24"
      icon={<Compass className="size-5" />}
      title="Página não encontrada"
      description="O endereço acessado não existe ou foi movido."
      action={
        <Link to="/">
          <Button variant="primary">Ir para o dashboard</Button>
        </Link>
      }
    />
  )
}
