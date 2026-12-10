import { useCallback, useMemo } from 'react'
import {
  parseAsArrayOf,
  parseAsInteger,
  parseAsString,
  useQueryStates,
} from 'nuqs'
import {
  getColumnFilterParser,
  getColumnFilters,
  getSortingStateParser,
  parseColumnFilter,
} from '@/lib/data-table-parsers'
import type { ColumnFilterItem, FilterVariant } from '@/lib/data-table-types'
import { parseFilters } from '@/hooks/data-table/use-resource-table'
import type { InferParsers } from '@/hooks/use-get-filter-params'
import { ColumnKey } from './schema'

const apiFilterParsers = {
  [ColumnKey.originalName]: parseAsString,
  [ColumnKey.resourceType]: parseAsString,
  [ColumnKey.mime]: parseAsString,
  [ColumnKey.status]: parseAsString,
  [ColumnKey.createdAt]: parseAsArrayOf(parseAsInteger, ','),
} as const

type FileFilters = InferParsers<typeof apiFilterParsers>
type FilterId = keyof FileFilters
const variants = {
  [ColumnKey.originalName]: 'text',
  [ColumnKey.resourceType]: 'select',
  [ColumnKey.mime]: 'text',
  [ColumnKey.status]: 'select',
  [ColumnKey.createdAt]: 'dateRange',
} as const satisfies Record<FilterId, FilterVariant>
const filterIds = Object.keys(variants) as FilterId[]
const filterParsers = Object.fromEntries(
  filterIds.map((id) => [id, getColumnFilterParser(id, variants[id])])
) as Record<FilterId, ReturnType<typeof getColumnFilterParser>>

export const fileAllowedSorts = [
  ColumnKey.originalName,
  ColumnKey.folder,
  ColumnKey.resourceType,
  ColumnKey.mime,
  ColumnKey.status,
  ColumnKey.size,
  ColumnKey.createdAt,
]
const queryParsers = {
  ...filterParsers,
  page: parseAsInteger.withDefault(1),
  perPage: parseAsInteger.withDefault(10),
  sort: getSortingStateParser(fileAllowedSorts).withDefault([]),
  search: parseAsString.withDefault(''),
}

/** Every reader/writer of a table filter must share nuqs' parsed value shape. */
export function useFileQueryParams() {
  const [query, setQuery] = useQueryStates(queryParsers)
  const filter = useMemo(
    () =>
      parseFilters(
        apiFilterParsers,
        getColumnFilters(filterIds, (id) => query[id] ?? [])
      ),
    [query]
  )
  const setFilterQuery = useCallback(
    (values: { [K in FilterId]?: FileFilters[K] | null }) => {
      const next: Partial<Record<FilterId, ColumnFilterItem[] | null>> = {}
      for (const id of filterIds) {
        if (!(id in values)) continue
        const value = values[id]
        next[id] =
          value == null
            ? null
            : [
                parseColumnFilter(
                  id,
                  variants[id],
                  Array.isArray(value) ? value.join(',') : value
                ),
              ]
      }
      return setQuery(next)
    },
    [setQuery]
  )
  const setSearch = useCallback(
    (value: string | null) => setQuery({ search: value }),
    [setQuery]
  )
  return {
    page: query.page,
    perPage: query.perPage,
    sorting: query.sort,
    search: query.search,
    filter,
    setFilterQuery,
    setSearch,
  }
}
