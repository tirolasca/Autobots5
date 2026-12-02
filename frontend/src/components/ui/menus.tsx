import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import * as RadixTooltip from '@radix-ui/react-tooltip'
import * as RadixTabs from '@radix-ui/react-tabs'
import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import { cn } from '@/lib/cn'

/* ------------------------------ Dropdown ------------------------------ */
export const Dropdown = DropdownMenu.Root
export const DropdownTrigger = DropdownMenu.Trigger

export function DropdownContent({ className, children, align = 'end', ...rest }: ComponentPropsWithoutRef<typeof DropdownMenu.Content>) {
  return (
    <DropdownMenu.Portal>
      <DropdownMenu.Content
        align={align}
        sideOffset={6}
        className={cn(
          'z-50 min-w-48 overflow-hidden rounded-lg border border-border-strong bg-elevated p-1 shadow-lg data-[state=open]:animate-[menu-in_.14s_ease-out]',
          className,
        )}
        {...rest}
      >
        {children}
      </DropdownMenu.Content>
    </DropdownMenu.Portal>
  )
}

export function DropdownItem({ className, danger, icon, children, ...rest }: ComponentPropsWithoutRef<typeof DropdownMenu.Item> & { danger?: boolean; icon?: ReactNode }) {
  return (
    <DropdownMenu.Item
      className={cn(
        'flex cursor-pointer select-none items-center gap-2 rounded-md px-2.5 py-1.5 text-sm outline-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
        danger ? 'text-danger data-[highlighted]:bg-danger-soft' : 'text-fg data-[highlighted]:bg-surface-2',
        className,
      )}
      {...rest}
    >
      {icon}
      {children}
    </DropdownMenu.Item>
  )
}
export const DropdownLabel = ({ children }: { children: ReactNode }) => (
  <DropdownMenu.Label className="px-2.5 py-1.5 text-xs font-medium text-fg-subtle">{children}</DropdownMenu.Label>
)
export const DropdownSeparator = () => <DropdownMenu.Separator className="my-1 h-px bg-border" />

/* ------------------------------ Tooltip ------------------------------ */
export const TooltipProvider = RadixTooltip.Provider

export function Tooltip({ content, children, side = 'top' }: { content: ReactNode; children: ReactNode; side?: 'top' | 'right' | 'bottom' | 'left' }) {
  return (
    <RadixTooltip.Root delayDuration={250}>
      <RadixTooltip.Trigger asChild>{children}</RadixTooltip.Trigger>
      <RadixTooltip.Portal>
        <RadixTooltip.Content
          side={side}
          sideOffset={6}
          className="z-[60] max-w-xs rounded-md border border-border-strong bg-elevated px-2.5 py-1.5 text-xs text-fg shadow-md"
        >
          {content}
        </RadixTooltip.Content>
      </RadixTooltip.Portal>
    </RadixTooltip.Root>
  )
}

/* -------------------------------- Tabs -------------------------------- */
export const Tabs = RadixTabs.Root
export function TabsList({ className, ...rest }: ComponentPropsWithoutRef<typeof RadixTabs.List>) {
  return <RadixTabs.List className={cn('flex gap-1 overflow-x-auto border-b border-border', className)} {...rest} />
}
export function TabsTrigger({ className, ...rest }: ComponentPropsWithoutRef<typeof RadixTabs.Trigger>) {
  return (
    <RadixTabs.Trigger
      className={cn(
        '-mb-px whitespace-nowrap border-b-2 border-transparent px-3 py-2 text-sm font-medium text-fg-muted transition-colors hover:text-fg data-[state=active]:border-primary data-[state=active]:text-fg',
        className,
      )}
      {...rest}
    />
  )
}
export const TabsContent = RadixTabs.Content
