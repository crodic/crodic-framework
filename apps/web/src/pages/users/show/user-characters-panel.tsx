import { useCallback, useMemo } from 'react'
import { format } from 'date-fns'
import type { ColumnDef } from '@tanstack/react-table'
import { BadgeCheckIcon, ExternalLinkIcon } from 'lucide-react'
import { parseAsString } from 'nuqs'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import type { RestQueryParams } from '@/lib/query-builder'
import {
  useRestResourceTable,
  type RestResourceQueryBuilderFn,
} from '@/hooks/use-rest-resource-table'
import { Badge } from '@/components/ui/badge'
import { DataTable } from '@/components/data-table/data-table'
import { DataTableColumnHeader } from '@/components/data-table/data-table-column-header'
import { DataTableSortList } from '@/components/data-table/data-table-sort-list'
import { DataTableToolbar } from '@/components/data-table/data-table-toolbar'
import { useDataUserCharacters } from '../queries'
import type { UserCosplayerCharacter } from '../schema'

const STATUS_BADGE: Record<string, string> = {
  active: 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30',
  pending: 'bg-amber-500/15 text-amber-600 border-amber-500/30',
  banned: 'bg-rose-500/15 text-rose-600 border-rose-500/30',
  merged: 'bg-slate-500/15 text-slate-500 border-slate-500/30',
}

const userCharacterFilterParsers = {
  characterName: parseAsString,
} as const

export function UserCharactersPanel({ userId }: { userId: string }) {
  const { t } = useTranslation()

  const queryHook = useCallback(
    (params: RestQueryParams) => useDataUserCharacters(userId, params),
    [userId]
  )

  const columns = useMemo<ColumnDef<UserCosplayerCharacter>[]>(
    () => [
      {
        id: 'characterName',
        accessorFn: (row) => row.characterName,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            label={t('users.show.charactersTable.portfolioEntry')}
          />
        ),
        cell: ({ row }) => {
          const item = row.original
          return (
            <div className='flex min-w-0 items-center gap-3 py-1'>
              {item.coverImageUrl ? (
                <img
                  src={item.coverImageUrl}
                  alt={item.characterName}
                  className='h-12 w-9 shrink-0 rounded border object-cover'
                />
              ) : (
                <div className='bg-muted text-muted-foreground flex h-12 w-9 shrink-0 items-center justify-center rounded border text-xs font-semibold'>
                  {item.characterName.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className='min-w-0'>
                <p className='truncate font-medium'>{item.characterName}</p>
                <p className='text-muted-foreground truncate text-xs'>
                  {item.seriesName || '—'}
                </p>
              </div>
            </div>
          )
        },
        meta: {
          label: t('users.show.charactersTable.portfolioEntry'),
          placeholder: t('users.show.charactersTable.searchPlaceholder'),
          variant: 'text',
        },
        enableColumnFilter: true,
        enableSorting: true,
      },
      {
        id: 'linkedCharacter',
        accessorFn: (row) => row.character?.name ?? '',
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            label={t('users.show.charactersTable.linkedCharacter')}
          />
        ),
        cell: ({ row }) => {
          const linked = row.original.character
          if (!linked) {
            return (
              <span className='text-muted-foreground text-xs'>
                {t('users.show.charactersTable.unlinked')}
              </span>
            )
          }
          return (
            <div className='flex flex-col gap-1'>
              <div className='flex items-center gap-1.5'>
                <Link
                  to={`/characters/${linked.id}/show`}
                  className='text-primary inline-flex items-center gap-1 font-medium hover:underline'
                >
                  <span>{linked.name}</span>
                  <ExternalLinkIcon className='size-3' />
                </Link>
                {linked.isOfficial && (
                  <BadgeCheckIcon className='text-primary size-3.5 shrink-0' />
                )}
                <Badge
                  variant='outline'
                  className={`text-[10px] ${STATUS_BADGE[linked.status] ?? ''}`}
                >
                  {t(`characters.statuses.${linked.status}`, linked.status)}
                </Badge>
              </div>
              {linked.series && (
                <Link
                  to={`/series/${linked.series.id}/show`}
                  className='text-muted-foreground hover:text-foreground text-xs hover:underline'
                >
                  {linked.series.name}
                </Link>
              )}
            </div>
          )
        },
        enableSorting: false,
      },
      {
        id: 'albumsCount',
        accessorFn: (row) => row.albumsCount,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            label={t('users.show.charactersTable.albumsCount')}
          />
        ),
        cell: ({ row }) => (
          <span className='font-mono text-sm tabular-nums'>
            {row.original.albumsCount}
          </span>
        ),
        enableSorting: true,
      },
      {
        id: 'photosCount',
        accessorFn: (row) => row.photosCount,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            label={t('users.show.charactersTable.photosCount')}
          />
        ),
        cell: ({ row }) => (
          <span className='font-mono text-sm tabular-nums'>
            {row.original.photosCount}
          </span>
        ),
        enableSorting: true,
      },
      {
        id: 'createdAt',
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
    ],
    [t]
  )

  const buildQuery: RestResourceQueryBuilderFn<
    typeof userCharacterFilterParsers
  > = useCallback((builder, filter) => {
    if (filter.characterName) {
      builder.filter('search', filter.characterName)
    }
  }, [])

  const {
    table,
    data = [],
    meta,
    isFetching,
  } = useRestResourceTable<
    UserCosplayerCharacter,
    typeof userCharacterFilterParsers
  >({
    columns,
    filterParsers: userCharacterFilterParsers,
    queryHook,
    buildQuery,
    initialState: {
      sorting: [{ id: 'createdAt', desc: true }],
    },
  })

  return (
    <DataTable
      table={table}
      isFetching={isFetching}
      totalRows={meta?.totalItems ?? data.length}
    >
      <DataTableToolbar table={table}>
        <DataTableSortList table={table} />
      </DataTableToolbar>
    </DataTable>
  )
}
