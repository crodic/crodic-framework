import type { ColumnDef } from '@/types/table'
import type { TFunction } from 'i18next'
import { Edit2, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { getDataTableActionsColumn } from '@/components/data-table/data-table-actions-column'
import { DataTableColumnHeader } from '@/components/data-table/data-table-column-header'
import {
  TableRowAction,
  TableRowActions,
} from '@/components/data-table/table-row-actions'
import { AdminFramePreview } from './frame-preview'
import type { AdminAvatarFrameItem } from './queries'

interface AvatarFrameColumnsOptions {
  t: TFunction
  onEdit: (frame: AdminAvatarFrameItem) => void
  onDelete: (frame: AdminAvatarFrameItem) => void
}

export function getAvatarFrameColumns({
  t,
  onEdit,
  onDelete,
}: AvatarFrameColumnsOptions): ColumnDef<AdminAvatarFrameItem>[] {
  return [
    {
      id: 'name',
      accessorFn: (row) => row.name,
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          label={t('cosplayerLevels.colFrameName', 'Avatar Frame')}
        />
      ),
      cell: ({ row }) => {
        const frame = row.original
        return (
          <div className='flex min-w-0 items-center gap-3 py-1'>
            <AdminFramePreview
              imageUrl={frame.imageUrl}
              scaleRatio={frame.scaleRatio}
              size={44}
            />
            <div className='min-w-0'>
              <div className='truncate font-medium'>{frame.name}</div>
              <div className='text-muted-foreground truncate font-mono text-xs'>
                {frame.imageUrl}
              </div>
            </div>
          </div>
        )
      },
      meta: {
        label: t('cosplayerLevels.colFrameName', 'Avatar Frame'),
        placeholder: t(
          'cosplayerLevels.searchFramesPlaceholder',
          'Search frames...'
        ),
        variant: 'text',
      },
      enableColumnFilter: true,
      enableSorting: true,
    },
    {
      id: 'minLevel',
      accessorFn: (row) => row.minLevel ?? 9999,
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          label={t('cosplayerLevels.colAssignedLevel', 'Unlock Level')}
        />
      ),
      cell: ({ row }) => {
        const minLevel = row.original.minLevel
        return minLevel !== null ? (
          <Badge variant='outline' className='tabular-nums'>
            Lv.{minLevel}
          </Badge>
        ) : (
          <span className='text-muted-foreground text-xs'>
            {t('cosplayerLevels.eventSpecialLabel', 'Event / Direct')}
          </span>
        )
      },
      enableSorting: true,
    },
    {
      id: 'scaleRatio',
      accessorFn: (row) => Number(row.scaleRatio ?? 1.45),
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          label={t('cosplayerLevels.fieldScaleRatio', 'Scale Ratio')}
        />
      ),
      cell: ({ row }) => (
        <span className='font-mono text-xs tabular-nums'>
          ×{Number(row.original.scaleRatio ?? 1.45).toFixed(2)}
        </span>
      ),
      enableSorting: true,
    },
    {
      id: 'sortOrder',
      accessorFn: (row) => Number(row.sortOrder ?? 0),
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          label={t('cosplayerLevels.fieldSortOrder', 'Sort Order')}
        />
      ),
      cell: ({ row }) => (
        <span className='text-muted-foreground text-xs tabular-nums'>
          #{row.original.sortOrder}
        </span>
      ),
      enableSorting: true,
    },
    {
      id: 'isActive',
      accessorFn: (row) => (row.isActive ? 'active' : 'hidden'),
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          label={t('cosplayerLevels.colStatus', 'Status')}
        />
      ),
      cell: ({ row }) =>
        row.original.isActive ? (
          <Badge variant='outline-success'>
            {t('cosplayerLevels.activeBadge', 'Active')}
          </Badge>
        ) : (
          <Badge variant='secondary'>
            {t('cosplayerLevels.hiddenBadge', 'Hidden')}
          </Badge>
        ),
      filterFn: (row, _id, filterValue) => {
        const val = row.original.isActive ? 'active' : 'hidden'
        if (Array.isArray(filterValue)) {
          return filterValue.length === 0 || filterValue.includes(val)
        }
        return !filterValue || val === filterValue
      },
      meta: {
        label: t('cosplayerLevels.colStatus', 'Status'),
        variant: 'select',
        options: [
          {
            label: t('cosplayerLevels.activeBadge', 'Active'),
            value: 'active',
          },
          {
            label: t('cosplayerLevels.hiddenBadge', 'Hidden'),
            value: 'hidden',
          },
        ],
      },
      enableColumnFilter: true,
      enableSorting: true,
    },
    getDataTableActionsColumn<AdminAvatarFrameItem>({
      wrapContent: false,
      meta: { variant: 'reset' },
      actions: ({ row }) => (
        <TableRowActions>
          <TableRowAction
            label={t('cosplayerLevels.editFrameAria', 'Edit frame')}
            icon={<Edit2 className='text-primary size-4' aria-hidden='true' />}
            onSelect={() => onEdit(row.original)}
          />
          <TableRowAction
            label={t('cosplayerLevels.deleteFrameAria', 'Delete frame')}
            icon={
              <Trash2 className='text-destructive size-4' aria-hidden='true' />
            }
            onSelect={() => onDelete(row.original)}
          />
        </TableRowActions>
      ),
      size: 48,
      enableHiding: false,
    }),
  ]
}
