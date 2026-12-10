import { useEffect, useMemo, useState } from 'react'
import type { RowData } from '@tanstack/react-table'
import {
  parseAsInteger,
  parseAsString,
  type SingleParser,
  useQueryState,
  useQueryStates,
} from 'nuqs'
import {
  getColumnFilterParser,
  getColumnFilters,
  getSortingStateParser,
} from '@/lib/data-table-parsers'
import type { ColumnFilterItem, FilterVariant } from '@/lib/data-table-types'
import {
  getDataTableColumnId,
  getDataTableLeafColumnDefs,
  getPlainFilterValue,
  normalizeColumnFilter,
} from '@/lib/data-table-utils'
import {
  RestQueryBuilder as QueryBuilder,
  type RestQueryParams as QueryParams,
} from '@/lib/query-builder'
import { useDataTable, type UseDataTableProps } from '@/hooks/use-data-table'
import type { InferParsers } from '@/hooks/use-get-filter-params'

type FilterParsers = Record<string, SingleParser<any>>
export type ResourceQueryBuilderFn<TParsers extends FilterParsers> = (
  builder: QueryBuilder,
  filter: InferParsers<TParsers>,
  search?: string
) => void
interface ResourceResult<TData> {
  data?: {
    data: TData[]
    meta?: { totalPages: number; totalItems?: number; [key: string]: unknown }
  }
  isFetching: boolean
}
export type ResourceOptions<
  TData extends RowData,
  TParsers extends FilterParsers,
> = Omit<UseDataTableProps<TData>, 'data' | 'pageCount' | 'mode'> & {
  queryHook: (params: QueryParams) => ResourceResult<TData>
  filterParsers: TParsers
  buildQuery: ResourceQueryBuilderFn<TParsers>
  allowedSorts?: readonly string[]
  initialColumnPinning?: { start?: string[]; end?: string[] }
}

export function parseFilters<TParsers extends FilterParsers>(
  parsers: TParsers,
  filters: ColumnFilterItem[]
): InferParsers<TParsers>
export function parseFilters(
  parsers: FilterParsers,
  filters: ColumnFilterItem[]
): Record<string, unknown> {
  const result: Record<string, unknown> = {}
  for (const filter of filters) {
    const parser = parsers[filter.id]
    if (!parser) continue
    const value = getPlainFilterValue(filter)
    const encoded = Array.isArray(value) ? value.join(',') : String(value ?? '')
    const parsed = parser.parse(encoded)
    if (parsed !== null) result[filter.id] = parsed
  }
  return result
}
const EMPTY_DATA: never[] = []

/** App query adapter; table state and URL parsing are owned by the registry hook. */
export function useResourceTable<
  TData extends RowData,
  TParsers extends FilterParsers,
>({
  queryHook: useQuery,
  buildQuery,
  filterParsers,
  allowedSorts,
  initialColumnPinning,
  clearOnDefault = true,
  ...props
}: ResourceOptions<TData, TParsers>) {
  const initialState = useMemo(
    () => ({
      columnPinning: {
        start: initialColumnPinning?.start ?? [],
        end: initialColumnPinning?.end ?? ['actions'],
      },
      ...props.initialState,
    }),
    [initialColumnPinning, props.initialState]
  )
  const filterColumns = useMemo(
    () =>
      getDataTableLeafColumnDefs(props.columns).flatMap((definition) => {
        const column = { ...props.defaultColumn, ...definition }
        const id = getDataTableColumnId(column)
        if (
          !id ||
          !column.enableColumnFilter ||
          column.meta?.variant === 'reset'
        )
          return []
        return [
          { id, variant: (column.meta?.variant ?? 'text') as FilterVariant },
        ]
      }),
    [props.columns, props.defaultColumn]
  )
  const queryOptions = useMemo(
    () => ({
      history: 'replace' as const,
      shallow: true,
      scroll: false,
      clearOnDefault,
    }),
    [clearOnDefault]
  )
  const queryKeys = props.queryKeys
  const [page] = useQueryState(
    queryKeys?.page ?? 'page',
    parseAsInteger.withOptions(queryOptions).withDefault(1)
  )
  const [perPage] = useQueryState(
    queryKeys?.perPage ?? 'perPage',
    parseAsInteger
      .withOptions(queryOptions)
      .withDefault(initialState.pagination?.pageSize ?? 10)
  )
  const [search] = useQueryState(
    'search',
    parseAsString.withOptions(queryOptions).withDefault('')
  )
  const sortingParser = useMemo(
    () =>
      getSortingStateParser(allowedSorts)
        .withOptions(queryOptions)
        .withDefault(initialState.sorting ?? []),
    [allowedSorts, initialState.sorting, queryOptions]
  )
  const [sorting] = useQueryState(queryKeys?.sort ?? 'sort', sortingParser)
  const filterStateParsers = useMemo(
    () =>
      Object.fromEntries(
        filterColumns.map(({ id, variant }) => [
          id,
          getColumnFilterParser(id, variant).withOptions(queryOptions),
        ])
      ),
    [filterColumns, queryOptions]
  )
  const [filterValues, setFilterValues] = useQueryStates(filterStateParsers)
  const urlFilters = useMemo(
    () =>
      getColumnFilters(
        filterColumns.map(({ id }) => id),
        (id) => filterValues[id] ?? []
      ),
    [filterColumns, filterValues]
  )
  const initialFilters = useMemo(
    () =>
      (initialState.columnFilters ?? []).map((filter) => {
        const variant =
          filterColumns.find(({ id }) => id === filter.id)?.variant ?? 'text'
        return normalizeColumnFilter(filter, variant) as ColumnFilterItem
      }),
    [filterColumns, initialState.columnFilters]
  )
  const [didSeedInitialFilters, setDidSeedInitialFilters] = useState(false)
  useEffect(() => {
    if (didSeedInitialFilters) return
    if (!urlFilters.length && initialFilters.length) {
      const values = Object.fromEntries(
        filterColumns.map(({ id }) => [id, null as ColumnFilterItem[] | null])
      )
      for (const filter of initialFilters) {
        const group = values[filter.id] as ColumnFilterItem[] | null
        values[filter.id] = [...(group ?? []), filter]
      }
      void setFilterValues(values as never).then(() =>
        setDidSeedInitialFilters(true)
      )
      return
    }
    setDidSeedInitialFilters(true)
  }, [
    didSeedInitialFilters,
    filterColumns,
    initialFilters,
    setFilterValues,
    urlFilters.length,
  ])
  const filters =
    urlFilters.length || didSeedInitialFilters ? urlFilters : initialFilters
  const filter = useMemo(
    () => parseFilters(filterParsers, filters),
    [filterParsers, filters]
  )
  const params = useMemo(() => {
    const builder = new QueryBuilder().page(page).limit(perPage)
    if (search) builder.search(search)
    for (const sort of sorting) {
      if (!allowedSorts || allowedSorts.includes(sort.id))
        builder.sortBy(sort.id, sort.desc ? 'desc' : 'asc')
    }
    buildQuery(builder, filter, search)
    return builder.build()
  }, [page, perPage, sorting, filter, buildQuery, search, allowedSorts])
  const result = useQuery(params)
  const { table } = useDataTable({
    ...props,
    clearOnDefault,
    initialState,
    data: result.data?.data ?? EMPTY_DATA,
    pageCount: result.data?.meta?.totalPages ?? 0,
    mode: 'server',
  })
  return {
    table,
    isFetching: result.isFetching,
    queryParams: params,
    filter,
    meta: result.data?.meta,
    data: result.data?.data ?? EMPTY_DATA,
    page,
    perPage,
    search,
  }
}
