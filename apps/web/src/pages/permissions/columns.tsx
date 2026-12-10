import { format } from 'date-fns'
import type { ColumnDef } from '@/types/table'
import { Badge } from '@/components/ui/badge'
import { getDataTableActionsColumn } from '@/components/data-table/data-table-actions-column'
import { DataTableColumnHeader } from '@/components/data-table/data-table-column-header'
import { getDataTableSelectColumn } from '@/components/data-table/data-table-select-column'
import ComponentTableRowActions from './component-table-row-action'
import { ColumnKey, type PermissionSchema } from './schema'

export function getPermissionsTableColumns(): ColumnDef<PermissionSchema>[] {
  return [
    getDataTableSelectColumn<PermissionSchema>({ size: 32 }),
    {
      id: ColumnKey.name,
      accessorFn: (row) => row.name,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} label='Name' />
      ),
      meta: {
        variant: 'text',
        placeholder: 'Name',
        label: 'Name',
      },
      cell: ({ row }) => (
        <div className='min-w-0'>
          <p className='truncate font-medium'>{row.original.name}</p>
          <p className='text-muted-foreground truncate font-mono text-xs'>
            {row.original.key}
          </p>
        </div>
      ),
      enableColumnFilter: true,
    },
    {
      id: ColumnKey.group,
      accessorFn: (row) => row.group,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} label='Group' />
      ),
      meta: {
        variant: 'text',
        placeholder: 'Group',
        label: 'Group',
      },
      cell: ({ row }) => (
        <Badge variant='secondary'>{row.original.group}</Badge>
      ),
      enableColumnFilter: true,
    },
    {
      id: ColumnKey.updatedAt,
      accessorFn: (row) => row.updatedAt,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} label='Updated At' />
      ),
      meta: {
        label: 'Updated At',
      },
      cell: ({ row }) => (
        <p className='truncate'>
          {format(new Date(row.original.updatedAt), 'dd/MM/yyyy HH:mm')}
        </p>
      ),
      enableColumnFilter: false,
    },
    getDataTableActionsColumn<PermissionSchema>({
      wrapContent: false,
      meta: { variant: 'reset' },
      actions: ({ row }) => <ComponentTableRowActions row={row} />,
      size: 40,
      enableHiding: false,
    }),
  ]
}
