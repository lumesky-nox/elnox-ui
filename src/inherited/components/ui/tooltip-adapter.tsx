// The Studio mounts expanded sidebar rows. This bridge retains a tooltip title
// for icon-only controls without loading the native sidebar/window context.
import type { ComponentProps, ReactNode } from 'react'
import { Slot } from 'radix-ui'

export function useSidebar() {
  return { isMobile: false, state: 'expanded' }
}
export function Tooltip({ children }: { children: ReactNode }) {
  return children
}
export function TooltipTrigger({ asChild, ...props }: ComponentProps<'span'> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : 'span'
  return <Comp {...props} />
}
export function TooltipContent({ placement: _placement, ...props }: ComponentProps<'span'> & { placement?: string }) {
  return <span {...props} />
}
