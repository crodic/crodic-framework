import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Shared selection mark for static and remote filter options. */
export function DataTableFilterIndicator({
  selected,
  multiple,
}: {
  selected: boolean
  multiple: boolean
}) {
  return (
    <span
      aria-hidden='true'
      data-slot='data-table-filter-indicator'
      data-selection={multiple ? 'checkbox' : 'radio'}
      data-state={selected ? 'checked' : 'unchecked'}
      className={cn(
        'flex size-4 shrink-0 items-center justify-center border',
        multiple ? 'rounded-sm' : 'rounded-full',
        selected ? 'border-primary bg-primary' : 'border-input bg-background'
      )}
    >
      {selected &&
        (multiple ? (
          <Check className='text-primary-foreground size-3' strokeWidth={3} />
        ) : (
          <span className='bg-primary-foreground size-1.5 rounded-full' />
        ))}
    </span>
  )
}
