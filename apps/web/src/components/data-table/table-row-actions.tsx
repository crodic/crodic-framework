import { Children, Fragment, isValidElement, type ReactNode } from 'react'
import { Eye } from 'lucide-react'
import { Link } from 'react-router'
import { cn } from '@/lib/utils'
import {
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'

export interface TableRowActionProps {
  label: ReactNode
  icon?: ReactNode
  to?: string
  onSelect?: () => void
  disabled?: boolean
  destructive?: boolean
  hidden?: boolean
}

/** Declarative menu action consumed by TableRowActions. */
export function TableRowAction(_props: TableRowActionProps) {
  return null
}

/** Keep dialogs mounted beside the menu when its portal closes. */
export function TableRowActions({ children }: { children: ReactNode }) {
  const actions: TableRowActionProps[] = []
  const companions: ReactNode[] = []
  const collect = (nodes: ReactNode) =>
    Children.forEach(nodes, (child) => {
      if (
        isValidElement<{ children?: ReactNode }>(child) &&
        child.type === Fragment
      )
        collect(child.props.children)
      else if (
        isValidElement<TableRowActionProps>(child) &&
        child.type === TableRowAction
      ) {
        if (!child.props.hidden) actions.push(child.props)
      } else if (child) companions.push(child)
    })
  collect(children)
  return (
    <>
      <DropdownMenuContent align='end' className='min-w-44'>
        {actions.map((action, index) => (
          <Fragment key={index}>
            {action.destructive &&
              index > 0 &&
              !actions[index - 1].destructive && <DropdownMenuSeparator />}
            <DropdownMenuItem
              disabled={action.disabled}
              onSelect={action.onSelect}
              asChild={Boolean(action.to && !action.disabled)}
              className={cn(
                'gap-2 [&_svg]:size-4',
                action.destructive && 'text-destructive focus:text-destructive'
              )}
            >
              {action.to && !action.disabled ? (
                <Link to={action.to}>
                  <span aria-hidden='true'>
                    {action.icon ?? <Eye className='size-4' />}
                  </span>
                  {action.label}
                </Link>
              ) : (
                <>
                  <span aria-hidden='true'>
                    {action.icon ?? <Eye className='size-4' />}
                  </span>
                  {action.label}
                </>
              )}
            </DropdownMenuItem>
          </Fragment>
        ))}
      </DropdownMenuContent>
      {companions}
    </>
  )
}
