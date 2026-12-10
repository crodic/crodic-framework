'use client'

import type * as React from 'react'
import type {
  CellContext,
  ColumnDef,
  Row,
  RowData,
} from '@tanstack/react-table'
import i18n from '@/i18n'
import { Ellipsis } from 'lucide-react'
import type { DataTableFeatures } from '@/lib/data-table-features'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { DataTableColumnHeader } from './data-table-column-header'

interface GetDataTableActionsColumnOptions<TData extends RowData> extends Omit<
  Partial<ColumnDef<DataTableFeatures, TData>>,
  'id' | 'cell'
> {
  actions: (context: CellContext<DataTableFeatures, TData>) => React.ReactNode
  /** Set false when actions renders its own menu content and sibling dialogs. */
  wrapContent?: boolean
  getAriaLabel?: (row: Row<DataTableFeatures, TData>) => string
}

export function getDataTableActionsColumn<TData extends RowData>({
  actions,
  wrapContent = true,
  getAriaLabel = (row) => `Open actions for row ${row.getDisplayIndex() + 1}`,
  size = 48,
  enableHiding = false,
  enableSorting = false,
  ...props
}: GetDataTableActionsColumnOptions<TData>): ColumnDef<
  DataTableFeatures,
  TData
> {
  return {
    id: 'actions',
    header: ({ column }) => (
      <DataTableColumnHeader
        column={column}
        label={i18n.t('dataTable.actions')}
      />
    ),
    cell: (context) => (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            aria-label={getAriaLabel(context.row)}
            variant='ghost'
            size='icon-sm'
            className='text-muted-foreground data-[state=open]:bg-accent'
          >
            <Ellipsis />
          </Button>
        </DropdownMenuTrigger>
        {wrapContent ? (
          <DropdownMenuContent align='end'>
            {actions(context)}
          </DropdownMenuContent>
        ) : (
          actions(context)
        )}
      </DropdownMenu>
    ),
    size,
    enableHiding,
    enableSorting,
    ...props,
  }
}
