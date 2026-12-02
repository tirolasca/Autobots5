import type { ReactNode } from 'react'
import { Dialog } from '@/components/ui'
import { DetailGrid } from './DetailGrid'

interface Props {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  items?: { label: string; value: ReactNode }[]
  children?: ReactNode
}

/** Painel lateral de detalhes: grade de campos + conteúdo extra (abas, listas). */
export function DetailsDrawer({ open, onClose, title, description, items, children }: Props) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title={title} description={description} variant="drawer">
      {items && <DetailGrid items={items} />}
      {children}
    </Dialog>
  )
}
