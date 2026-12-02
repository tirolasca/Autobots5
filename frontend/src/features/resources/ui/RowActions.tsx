import { Eye, MoreHorizontal, Pencil, Trash2 } from 'lucide-react'
import { Button, Dropdown, DropdownContent, DropdownItem, DropdownSeparator, DropdownTrigger } from '@/components/ui'

interface Props {
  onDetails?: () => void
  onEdit?: () => void
  onDelete?: () => void
  label: string
}

export function RowActions({ onDetails, onEdit, onDelete, label }: Props) {
  if (!onDetails && !onEdit && !onDelete) return null
  return (
    <Dropdown>
      <DropdownTrigger asChild>
        <Button variant="ghost" size="icon" className="size-8" aria-label={`Ações para ${label}`}>
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownTrigger>
      <DropdownContent>
        {onDetails && (
          <DropdownItem icon={<Eye className="size-4" />} onSelect={onDetails}>
            Detalhes
          </DropdownItem>
        )}
        {onEdit && (
          <DropdownItem icon={<Pencil className="size-4" />} onSelect={onEdit}>
            Editar
          </DropdownItem>
        )}
        {onDelete && (
          <>
            {(onDetails || onEdit) && <DropdownSeparator />}
            <DropdownItem danger icon={<Trash2 className="size-4" />} onSelect={onDelete}>
              Excluir
            </DropdownItem>
          </>
        )}
      </DropdownContent>
    </Dropdown>
  )
}
