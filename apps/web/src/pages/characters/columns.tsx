import { format } from 'date-fns'
import type { ColumnDef } from '@/types/table'
import type { TFunction } from 'i18next'
import {
  BadgeCheckIcon,
  CheckCircle2Icon,
  EyeIcon,
  GitMergeIcon,
  PencilIcon,
  TrashIcon,
} from 'lucide-react'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { getDataTableActionsColumn } from '@/components/data-table/data-table-actions-column'
import { DataTableColumnHeader } from '@/components/data-table/data-table-column-header'
import {
  TableRowAction,
  TableRowActions,
} from '@/components/data-table/table-row-actions'
import { CharacterColumnKey, type CharacterSummary } from './schema'
import type { SeriesOption } from './types'

const STATUS_BADGE: Record<string, string> = {
  active: 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30',
  pending: 'bg-amber-500/15 text-amber-600 border-amber-500/30',
  banned: 'bg-rose-500/15 text-rose-600 border-rose-500/30',
  merged: 'bg-slate-500/15 text-slate-500 border-slate-500/30',
}

interface CharacterColumnsOptions {
  t: TFunction
  seriesOptions: SeriesOption[]
  onView: (row: CharacterSummary) => void
  onApprove: (row: CharacterSummary) => void
  onEdit: (row: CharacterSummary) => void
  onMerge: (row: CharacterSummary) => void
  onDelete: (row: CharacterSummary) => void
}

export function getCharactersTableColumns({
  t,
  seriesOptions,
  onView,
  onApprove,
  onEdit,
  onMerge,
  onDelete,
}: CharacterColumnsOptions): ColumnDef<CharacterSummary>[] {
  return [
    {
      id: CharacterColumnKey.name,
      accessorFn: (row) => row.name,
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          label={t('characters.table.character')}
        />
      ),
      cell: ({ row }) => {
        const item = row.original
        return (
          <div className='flex min-w-0 items-center gap-3 py-1'>
            {item.avatarUrl ? (
              <img
                src={item.avatarUrl}
                alt={item.name}
                className='h-12 w-9 shrink-0 rounded border object-cover'
              />
            ) : (
              <div className='bg-muted text-muted-foreground flex h-12 w-9 shrink-0 items-center justify-center rounded border text-xs font-semibold'>
                {item.name.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className='min-w-0'>
              <div className='flex items-center gap-1.5 font-medium'>
                <span className='truncate'>{item.name}</span>
                {item.isOfficial && (
                  <BadgeCheckIcon className='text-primary size-4 shrink-0' />
                )}
              </div>
              <p className='text-muted-foreground truncate font-mono text-xs'>
                /{item.slug}
              </p>
            </div>
          </div>
        )
      },
      meta: {
        label: t('characters.table.character'),
        placeholder: t('characters.searchPlaceholder'),
        variant: 'text',
      },
      enableColumnFilter: true,
      enableSorting: true,
    },
    {
      id: CharacterColumnKey.seriesId,
      accessorFn: (row) => row.series?.name ?? '',
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          label={t('characters.table.series')}
        />
      ),
      cell: ({ row }) =>
        row.original.series ? (
          <Link
            to={`/series/${row.original.series.id}/show`}
            onClick={(e) => e.stopPropagation()}
          >
            <Badge variant='secondary' className='hover:underline'>
              {row.original.series.name}
            </Badge>
          </Link>
        ) : (
          <span className='text-muted-foreground text-xs'>
            {t('characters.table.standalone')}
          </span>
        ),
      meta: {
        label: t('characters.table.series'),
        variant: 'select',
        options: seriesOptions.map((s) => ({
          label: s.name,
          value: s.id,
        })),
      },
      enableColumnFilter: true,
      enableSorting: false,
    },
    {
      id: CharacterColumnKey.status,
      accessorFn: (row) => row.status,
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          label={t('characters.table.status')}
        />
      ),
      cell: ({ row }) => (
        <Badge
          variant='outline'
          className={STATUS_BADGE[row.original.status] ?? ''}
        >
          {t(`characters.statuses.${row.original.status}`, row.original.status)}
        </Badge>
      ),
      meta: {
        label: t('characters.table.status'),
        variant: 'select',
        options: (['pending', 'active', 'merged', 'banned'] as const).map(
          (st) => ({
            label: t(`characters.statuses.${st}`),
            value: st,
          })
        ),
      },
      enableColumnFilter: true,
      enableSorting: false,
    },
    {
      id: CharacterColumnKey.postsCount,
      accessorFn: (row) => row.postsCount,
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          label={t('characters.table.postsHeader', 'Posts')}
        />
      ),
      cell: ({ row }) => (
        <span className='font-mono text-sm tabular-nums'>
          {row.original.postsCount}
        </span>
      ),
      enableSorting: true,
    },
    {
      id: CharacterColumnKey.cosplayersCount,
      accessorFn: (row) => row.cosplayersCount,
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          label={t('characters.table.cosplayersHeader', 'Cosplayers')}
        />
      ),
      cell: ({ row }) => (
        <span className='font-mono text-sm tabular-nums'>
          {row.original.cosplayersCount}
        </span>
      ),
      enableSorting: true,
    },
    {
      id: CharacterColumnKey.createdAt,
      accessorFn: (row) => row.createdAt,
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          label={t('common.createdAt', 'Created At')}
        />
      ),
      cell: ({ row }) =>
        row.original.createdAt ? (
          <span className='text-muted-foreground text-xs whitespace-nowrap'>
            {format(new Date(row.original.createdAt), 'dd/MM/yyyy')}
          </span>
        ) : (
          '—'
        ),
      enableSorting: true,
    },
    getDataTableActionsColumn<CharacterSummary>({
      wrapContent: false,
      meta: { variant: 'reset' },
      actions: ({ row }) => {
        const item = row.original
        return (
          <TableRowActions>
            <TableRowAction
              label={t('buttons.view', 'View')}
              icon={<EyeIcon className='size-4' />}
              onSelect={() => onView(item)}
            />
            <TableRowAction
              label={t('characters.actions.approve')}
              icon={<CheckCircle2Icon className='size-4 text-emerald-600' />}
              hidden={item.status !== 'pending'}
              onSelect={() => onApprove(item)}
            />
            <TableRowAction
              label={t('characters.actions.edit')}
              icon={<PencilIcon className='size-4' />}
              onSelect={() => onEdit(item)}
            />
            <TableRowAction
              label={t('characters.actions.merge')}
              icon={<GitMergeIcon className='size-4' />}
              onSelect={() => onMerge(item)}
            />
            <TableRowAction
              label={t('characters.actions.delete')}
              icon={<TrashIcon className='size-4' />}
              destructive
              onSelect={() => onDelete(item)}
            />
          </TableRowActions>
        )
      },
      size: 140,
    }),
  ]
}
