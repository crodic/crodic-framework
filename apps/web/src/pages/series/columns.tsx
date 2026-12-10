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
import { Badge } from '@/components/ui/badge'
import { getDataTableActionsColumn } from '@/components/data-table/data-table-actions-column'
import { DataTableColumnHeader } from '@/components/data-table/data-table-column-header'
import {
  TableRowAction,
  TableRowActions,
} from '@/components/data-table/table-row-actions'
import { SeriesColumnKey, type SeriesSummary } from './schema'

const STATUS_BADGE: Record<string, string> = {
  active: 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30',
  pending: 'bg-amber-500/15 text-amber-600 border-amber-500/30',
  banned: 'bg-rose-500/15 text-rose-600 border-rose-500/30',
  merged: 'bg-slate-500/15 text-slate-500 border-slate-500/30',
}

interface SeriesColumnsOptions {
  t: TFunction
  onView: (row: SeriesSummary) => void
  onApprove: (row: SeriesSummary) => void
  onEdit: (row: SeriesSummary) => void
  onMerge: (row: SeriesSummary) => void
  onDelete: (row: SeriesSummary) => void
}

export function getSeriesTableColumns({
  t,
  onView,
  onApprove,
  onEdit,
  onMerge,
  onDelete,
}: SeriesColumnsOptions): ColumnDef<SeriesSummary>[] {
  return [
    {
      id: SeriesColumnKey.name,
      accessorFn: (row) => row.name,
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          label={t('series.table.series')}
        />
      ),
      cell: ({ row }) => {
        const item = row.original
        return (
          <div className='flex min-w-0 items-center gap-3 py-1'>
            {item.posterUrl ? (
              <img
                src={item.posterUrl}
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
        label: t('series.table.series'),
        placeholder: t('series.searchPlaceholder'),
        variant: 'text',
      },
      enableColumnFilter: true,
      enableSorting: true,
    },
    {
      id: SeriesColumnKey.mediaType,
      accessorFn: (row) => row.mediaType,
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          label={t('series.table.mediaType')}
        />
      ),
      cell: ({ row }) => (
        <Badge variant='outline' className='uppercase'>
          {t(
            `series.mediaTypes.${row.original.mediaType}`,
            row.original.mediaType
          )}
        </Badge>
      ),
      meta: {
        label: t('series.table.mediaType'),
        variant: 'select',
        options: (
          [
            'anime',
            'game',
            'manga',
            'vtuber',
            'movie',
            'novel',
            'other',
          ] as const
        ).map((mt) => ({
          label: t(`series.mediaTypes.${mt}`),
          value: mt,
        })),
      },
      enableColumnFilter: true,
      enableSorting: false,
    },
    {
      id: SeriesColumnKey.status,
      accessorFn: (row) => row.status,
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          label={t('series.table.status')}
        />
      ),
      cell: ({ row }) => (
        <Badge
          variant='outline'
          className={STATUS_BADGE[row.original.status] ?? ''}
        >
          {t(`series.statuses.${row.original.status}`, row.original.status)}
        </Badge>
      ),
      meta: {
        label: t('series.table.status'),
        variant: 'select',
        options: (['pending', 'active', 'merged', 'banned'] as const).map(
          (st) => ({
            label: t(`series.statuses.${st}`),
            value: st,
          })
        ),
      },
      enableColumnFilter: true,
      enableSorting: false,
    },
    {
      id: SeriesColumnKey.charactersCount,
      accessorFn: (row) => row.charactersCount,
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          label={t('series.table.charactersHeader', 'Characters')}
        />
      ),
      cell: ({ row }) => (
        <span className='font-mono text-sm tabular-nums'>
          {row.original.charactersCount}
        </span>
      ),
      enableSorting: true,
    },
    {
      id: SeriesColumnKey.postsCount,
      accessorFn: (row) => row.postsCount,
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          label={t('series.table.postsHeader', 'Posts')}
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
      id: SeriesColumnKey.createdAt,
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
    getDataTableActionsColumn<SeriesSummary>({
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
              label={t('series.actions.approve')}
              icon={<CheckCircle2Icon className='size-4 text-emerald-600' />}
              hidden={item.status !== 'pending'}
              onSelect={() => onApprove(item)}
            />
            <TableRowAction
              label={t('series.actions.edit')}
              icon={<PencilIcon className='size-4' />}
              onSelect={() => onEdit(item)}
            />
            <TableRowAction
              label={t('series.actions.merge')}
              icon={<GitMergeIcon className='size-4' />}
              onSelect={() => onMerge(item)}
            />
            <TableRowAction
              label={t('series.actions.delete')}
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
