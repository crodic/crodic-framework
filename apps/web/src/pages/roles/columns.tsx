import { format } from 'date-fns'
import app from '@/config/app'
import i18n from '@/i18n'
import type { ColumnDef } from '@/types/table'
import { Text } from 'lucide-react'
import { getDataTableActionsColumn } from '@/components/data-table/data-table-actions-column'
import { DataTableColumnHeader } from '@/components/data-table/data-table-column-header'
import { getDataTableSelectColumn } from '@/components/data-table/data-table-select-column'
import ComponentTableRowActions from './component-table-row-action'
import { ColumnKey, type RoleSchema } from './schema'

export function getRolesTableColumns(): ColumnDef<RoleSchema>[] {
  return [
    getDataTableSelectColumn<RoleSchema>({ size: 32 }),
    {
      id: ColumnKey.name,
      accessorFn: (row) => row.name,
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          label={i18n.t('roles.table.name')}
        />
      ),
      meta: {
        variant: 'text',
        placeholder: i18n.t('roles.table.name'),
        label: i18n.t('roles.table.name'),
        icon: Text,
      },
      cell: ({ row }) => (
        <p className='truncate overflow-hidden'>{row.original.name}</p>
      ),
      enableColumnFilter: true,
    },
    {
      id: ColumnKey.permissions,
      accessorFn: (row) => row.permissions,
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          label={i18n.t('roles.table.permissions')}
        />
      ),
      cell: ({ row }) => (
        <p className='truncate overflow-hidden'>
          {app.isSupperAdmin(row.original.permissions)
            ? 'Super Admin'
            : `${row.original.permissions.length} permissions`}
        </p>
      ),
      enableColumnFilter: false,
      enableHiding: false,
      enableSorting: false,
    },
    {
      id: ColumnKey.createdAt,
      accessorFn: (row) => row.createdAt,
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          label={i18n.t('roles.table.createdAt')}
        />
      ),
      meta: {
        label: i18n.t('roles.table.createdAt'),
      },
      cell: ({ row }) => (
        <p className='truncate overflow-hidden'>
          {format(new Date(row.original.createdAt), 'dd/MM/yyyy HH:mm')}
        </p>
      ),
      enableColumnFilter: false,
    },
    getDataTableActionsColumn<RoleSchema>({
      wrapContent: false,
      meta: { variant: 'reset' },
      actions: ({ row }) => <ComponentTableRowActions row={row} />,
      size: 40,
      enableHiding: false,
    }),
  ]
}
