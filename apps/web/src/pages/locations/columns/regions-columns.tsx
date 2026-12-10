import i18n from '@/i18n'
import type { ColumnDef } from '@/types/table'
import { Edit2Icon, GlobeIcon, Trash2Icon } from 'lucide-react'
import { getDataTableActionsColumn } from '@/components/data-table/data-table-actions-column'
import { DataTableColumnHeader } from '@/components/data-table/data-table-column-header'
import { getDataTableSelectColumn } from '@/components/data-table/data-table-select-column'
import {
  TableRowAction,
  TableRowActions,
} from '@/components/data-table/table-row-actions'
import { RegionColumnKey, type RegionSchema } from '../schema'

interface GetRegionsColumnsProps {
  onEdit: (region: RegionSchema) => void
  onDelete: (region: RegionSchema) => void
}

export function getRegionsTableColumns({
  onEdit,
  onDelete,
}: GetRegionsColumnsProps): ColumnDef<RegionSchema>[] {
  return [
    getDataTableSelectColumn<RegionSchema>({ size: 32 }),
    {
      id: RegionColumnKey.name,
      accessorFn: (row) => row.name,
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          label={i18n.t('locations.fields.name', 'Region Name')}
        />
      ),
      cell: ({ row }) => (
        <div className='flex items-center gap-2 font-medium'>
          <GlobeIcon className='text-primary size-4 shrink-0' />
          <span>{row.original.name}</span>
        </div>
      ),
      meta: {
        variant: 'text',
        placeholder: i18n.t('locations.fields.name', 'Region Name'),
        label: i18n.t('locations.fields.name', 'Region Name'),
        icon: GlobeIcon,
      },
      enableColumnFilter: true,
      enableSorting: true,
    },
    {
      id: RegionColumnKey.createdAt,
      accessorFn: (row) => row.createdAt,
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          label={i18n.t('locations.fields.createdAt', 'Created At')}
        />
      ),
      cell: ({ row }) => (
        <span className='text-muted-foreground text-xs'>
          {row.original.createdAt
            ? new Date(row.original.createdAt).toLocaleDateString()
            : '—'}
        </span>
      ),
      enableSorting: true,
    },
    getDataTableActionsColumn<RegionSchema>({
      wrapContent: false,
      meta: { variant: 'reset' },
      actions: ({ row }) => (
        <TableRowActions>
          <TableRowAction
            label={<>{i18n.t('buttons.edit', 'Edit')}</>}
            icon={<Edit2Icon className='mr-2 size-4' />}
            onSelect={() => onEdit(row.original)}
          />
          <TableRowAction
            label={<>{i18n.t('buttons.delete', 'Delete')}</>}
            icon={<Trash2Icon className='mr-2 size-4' />}
            onSelect={() => onDelete(row.original)}
            destructive
          />
        </TableRowActions>
      ),
      size: 50,
      enableHiding: false,
    }),
  ]
}
