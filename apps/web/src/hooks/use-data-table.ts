import * as React from 'react'
import {
  type ColumnFiltersState,
  type ColumnOrderState,
  type ColumnVisibilityState,
  type ExpandedState,
  functionalUpdate,
  type PaginationState,
  type RowData,
  type SortingState,
  type TableOptions,
  type Updater,
  useTable,
} from '@tanstack/react-table'
import {
  parseAsInteger,
  parseAsStringEnum,
  useQueryState,
  type UseQueryStateOptions,
  useQueryStates,
} from 'nuqs'
import {
  type DataTableFeatures,
  dataTableFeatures,
} from '@/lib/data-table-features'
import {
  getColumnFilterParser,
  getColumnFilters,
  getColumnFiltersKey,
  getSortingStateParser,
  sortColumnFiltersBySearch,
} from '@/lib/data-table-parsers'
import type {
  ColumnFilterItem,
  DataTableQueryKeys,
  FilterVariant,
  JoinOperator,
} from '@/lib/data-table-types'
import {
  getActiveFilters,
  getDataTableColumnId,
  getDataTableColumnVisibility,
  getDataTableLeafColumnDefs,
  JOIN_OPERATORS,
  normalizeColumnFilter,
} from '@/lib/data-table-utils'
import { useDebouncedCallback } from '@/hooks/use-debounced-callback'

const PAGE_KEY = 'page'
const PER_PAGE_KEY = 'perPage'
const SORT_KEY = 'sort'
const JOIN_OPERATOR_KEY = 'joinOperator'
const DEBOUNCE_MS = 300
const THROTTLE_MS = 50
const DEFAULT_PAGE_SIZE = 10
const EMPTY_SORTING: SortingState = []

interface FiltersDraft {
  filters: ColumnFiltersState
  urlFiltersKey: string
}

type UseDataTableProps<TData extends RowData> = Omit<
  TableOptions<DataTableFeatures, TData>,
  | 'state'
  | 'pageCount'
  | 'features'
  | 'manualFiltering'
  | 'manualPagination'
  | 'manualSorting'
> & {
  queryKeys?: Partial<DataTableQueryKeys>
  history?: 'push' | 'replace'
  debounceMs?: number
  throttleMs?: number
  clearOnDefault?: boolean
  scroll?: boolean
  shallow?: boolean
  startTransition?: React.TransitionStartFunction
  storageKey?: string
  enableVisibilityPersistence?: boolean
  enableOrderPersistence?: boolean
} & (
    | {
        mode?: 'server'
        pageCount: number
      }
    | {
        mode: 'client'
        pageCount?: never
      }
  )

function useDataTable<TData extends RowData>({
  columns,
  mode = 'server',
  pageCount,
  initialState,
  queryKeys,
  history = 'replace',
  debounceMs = DEBOUNCE_MS,
  throttleMs = THROTTLE_MS,
  clearOnDefault = false,
  scroll = false,
  shallow: shallowProp = true,
  startTransition,
  storageKey,
  enableVisibilityPersistence = true,
  enableOrderPersistence = true,
  ...props
}: UseDataTableProps<TData>) {
  const isServer = mode === 'server'
  const shallow = isServer ? shallowProp : true

  const pageKey = queryKeys?.page ?? PAGE_KEY
  const perPageKey = queryKeys?.perPage ?? PER_PAGE_KEY
  const sortKey = queryKeys?.sort ?? SORT_KEY
  const joinOperatorKey = queryKeys?.joinOperator ?? JOIN_OPERATOR_KEY

  const queryStateOptions = React.useMemo<
    Omit<UseQueryStateOptions<string>, 'parse'>
  >(
    () => ({
      history,
      scroll,
      shallow,
      throttleMs,
      debounceMs,
      clearOnDefault,
      startTransition,
    }),
    [
      history,
      scroll,
      shallow,
      throttleMs,
      debounceMs,
      clearOnDefault,
      startTransition,
    ]
  )

  const [initialTableState] = React.useState(initialState)

  const pageParser = React.useMemo(
    () => parseAsInteger.withOptions(queryStateOptions).withDefault(1),
    [queryStateOptions]
  )
  const perPageParser = React.useMemo(
    () =>
      parseAsInteger
        .withOptions(queryStateOptions)
        .withDefault(
          initialTableState?.pagination?.pageSize ?? DEFAULT_PAGE_SIZE
        ),
    [initialTableState, queryStateOptions]
  )

  const [page, setPage] = useQueryState(pageKey, pageParser)
  const [perPage, setPerPage] = useQueryState(perPageKey, perPageParser)

  const pagination = React.useMemo<PaginationState>(
    () => ({ pageIndex: page - 1, pageSize: perPage }),
    [page, perPage]
  )

  function onPaginationChange(updater: Updater<PaginationState>) {
    const next = functionalUpdate(updater, pagination)
    void setPage(next.pageIndex + 1)
    void setPerPage(next.pageSize)
  }

  const leafColumnDefs = React.useMemo(
    () =>
      getDataTableLeafColumnDefs(columns).map((column) => ({
        ...props.defaultColumn,
        ...column,
      })),
    [columns, props.defaultColumn]
  )

  const columnIndex = React.useMemo(() => {
    const sortableIds = new Set<string>()
    const filterableVariants = new Map<string, FilterVariant>()

    for (const column of leafColumnDefs) {
      const id = getDataTableColumnId(column)
      if (id === undefined) continue
      const hasAccessor = 'accessorKey' in column || 'accessorFn' in column
      if (hasAccessor && column.enableSorting !== false) {
        sortableIds.add(id)
      }
      if (!column.enableColumnFilter || column.meta?.variant === 'reset')
        continue

      filterableVariants.set(id, column.meta?.variant ?? 'text')
    }

    return {
      sortableIds,
      filterableIds: [...filterableVariants.keys()],
      variantById: Object.fromEntries(filterableVariants),
      normalizeColumnFilters: (filters: ColumnFiltersState) =>
        filters.map((filter) =>
          normalizeColumnFilter(
            filter,
            filterableVariants.get(filter.id) ?? 'text'
          )
        ),
    }
  }, [leafColumnDefs])

  const sortingParser = React.useMemo(
    () =>
      getSortingStateParser(columnIndex.sortableIds)
        .withOptions(queryStateOptions)
        .withDefault(initialTableState?.sorting ?? EMPTY_SORTING),
    [columnIndex, initialTableState, queryStateOptions]
  )

  const [sorting, setSorting] = useQueryState(sortKey, sortingParser)

  function onSortingChange(updater: Updater<SortingState>) {
    void setSorting(functionalUpdate(updater, sorting))
  }

  const joinOperatorParser = React.useMemo(
    () =>
      parseAsStringEnum([...JOIN_OPERATORS])
        .withOptions(queryStateOptions)
        .withDefault(initialTableState?.joinOperator ?? 'and'),
    [initialTableState, queryStateOptions]
  )

  const [joinOperator, setJoinOperator] = useQueryState(
    joinOperatorKey,
    joinOperatorParser
  )

  function onJoinOperatorChange(updater: Updater<JoinOperator>) {
    void setJoinOperator(functionalUpdate(updater, joinOperator))
  }

  const filterParsers = React.useMemo(
    () =>
      Object.fromEntries(
        columnIndex.filterableIds.map((id) => [
          id,
          getColumnFilterParser(
            id,
            columnIndex.variantById[id] ?? 'text'
          ).withOptions(queryStateOptions),
        ])
      ),
    [columnIndex, queryStateOptions]
  )

  const [filterParams, setFilterParams] = useQueryStates(filterParsers)

  const search = React.useSyncExternalStore(
    subscribeToHistory,
    getLocationSearch,
    getServerLocationSearch
  )

  const filterOrder = React.useMemo(() => {
    const filterableIds = new Set(columnIndex.filterableIds)
    return [...new Set(new URLSearchParams(search).keys())]
      .filter((key) => filterableIds.has(key))
      .join('&')
  }, [columnIndex, search])

  const urlFilters = React.useMemo(
    () =>
      sortColumnFiltersBySearch(
        getColumnFilters(
          columnIndex.filterableIds,
          (id) => filterParams[id] ?? []
        ),
        filterOrder
      ),
    [columnIndex, filterParams, filterOrder]
  )
  const urlFiltersKey = getColumnFiltersKey(urlFilters)

  const [filtersDraft, setFiltersDraft] = React.useState<FiltersDraft | null>(
    () => {
      const initialFilters = initialTableState?.columnFilters
      if (urlFilters.length > 0 || !initialFilters?.length) return null

      return {
        filters: columnIndex.normalizeColumnFilters(initialFilters),
        urlFiltersKey,
      }
    }
  )

  const columnFilters =
    filtersDraft !== null && filtersDraft.urlFiltersKey === urlFiltersKey
      ? filtersDraft.filters
      : urlFilters

  const debouncedWriteFilters = useDebouncedCallback(
    (columnFilters: ColumnFiltersState, sourceUrlFiltersKey: string) => {
      if (sourceUrlFiltersKey !== urlFiltersKey) return

      const filters = getActiveFilters(
        columnIndex.normalizeColumnFilters(columnFilters)
      ).filter((filter) =>
        Object.prototype.hasOwnProperty.call(columnIndex.variantById, filter.id)
      )
      const params = new Map<string, ColumnFilterItem[] | null>()

      for (const filter of filters) {
        const group = params.get(filter.id)
        if (group) group.push(filter)
        else params.set(filter.id, [filter])
      }
      for (const id of columnIndex.filterableIds) {
        if (!params.has(id)) params.set(id, null)
      }

      const nextUrlFiltersKey = getColumnFiltersKey(filters)
      setFiltersDraft(
        (prev) => prev && { ...prev, urlFiltersKey: nextUrlFiltersKey }
      )
      void setPage(1)
      void setFilterParams(Object.fromEntries(params))
    },
    debounceMs
  )

  function onColumnFiltersChange(updater: Updater<ColumnFiltersState>) {
    const filters = functionalUpdate(updater, columnFilters)
    setFiltersDraft({ filters, urlFiltersKey })
    debouncedWriteFilters(filters, urlFiltersKey)
  }

  // Both persistence settings use the same table identity.
  const persistenceId = React.useMemo(() => {
    if (typeof window === 'undefined') return undefined

    const pathname = window.location.pathname
      .replace(/\/[0-9a-fA-F-]{8,}(?=\/|$)/g, '/:id')
      .replace(/\/\d+(?=\/|$)/g, '/:id')
    const signature = leafColumnDefs
      .map(getDataTableColumnId)
      .filter((id) => id !== undefined)
      .sort()
      .join(',')

    let hash = 0
    for (let i = 0; i < signature.length; i++) {
      hash = (hash << 5) - hash + signature.charCodeAt(i)
      hash |= 0
    }
    return `${pathname}:${Math.abs(hash).toString(36)}`
  }, [leafColumnDefs])

  const effectiveStorageKey = enableVisibilityPersistence
    ? (storageKey ??
      (persistenceId ? `data-table-visibility:${persistenceId}` : undefined))
    : undefined

  const normalizeVisibility = React.useCallback(
    (visibility: unknown) =>
      getDataTableColumnVisibility(
        leafColumnDefs,
        visibility,
        props.enableHiding
      ),
    [leafColumnDefs, props.enableHiding]
  )

  const [columnVisibility, setColumnVisibility] =
    React.useState<ColumnVisibilityState>(() =>
      normalizeVisibility(initialState?.columnVisibility)
    )

  const resolvedColumnVisibility = React.useMemo(
    () => normalizeVisibility(columnVisibility),
    [columnVisibility, normalizeVisibility]
  )
  const [hydratedStorageKey, setHydratedStorageKey] = React.useState<string>()

  // Hydrate saved column visibility on client
  React.useEffect(() => {
    if (!effectiveStorageKey) return
    try {
      const saved = window.localStorage.getItem(effectiveStorageKey)
      if (saved) {
        const parsed: unknown = JSON.parse(saved)
        if (
          typeof parsed === 'object' &&
          parsed !== null &&
          !Array.isArray(parsed)
        ) {
          setColumnVisibility((prev) => ({ ...prev, ...parsed }))
        }
      }
    } catch {
      // Ignore parse or storage read errors
    }
    setHydratedStorageKey(effectiveStorageKey)
  }, [effectiveStorageKey])

  // Persist column visibility changes to localStorage
  React.useEffect(() => {
    if (!effectiveStorageKey || hydratedStorageKey !== effectiveStorageKey)
      return
    try {
      window.localStorage.setItem(
        effectiveStorageKey,
        JSON.stringify(resolvedColumnVisibility)
      )
    } catch {
      // Ignore storage write errors (e.g. storage full or restricted)
    }
  }, [resolvedColumnVisibility, effectiveStorageKey, hydratedStorageKey])

  function onColumnVisibilityChange(updater: Updater<ColumnVisibilityState>) {
    setColumnVisibility((old: ColumnVisibilityState) =>
      normalizeVisibility(functionalUpdate(updater, old))
    )
  }

  const effectiveOrderStorageKey = enableOrderPersistence
    ? storageKey
      ? `${storageKey}:order`
      : persistenceId
        ? `data-table-order:${persistenceId}`
        : undefined
    : undefined

  const [columnOrder, setColumnOrder] = React.useState<ColumnOrderState>(
    () => initialTableState?.columnOrder ?? []
  )

  const [hydratedOrderStorageKey, setHydratedOrderStorageKey] =
    React.useState<string>()

  // Hydrate saved column order on client
  React.useEffect(() => {
    if (!effectiveOrderStorageKey) return
    try {
      const saved = window.localStorage.getItem(effectiveOrderStorageKey)
      if (saved) {
        const parsed = JSON.parse(saved) as ColumnOrderState
        if (Array.isArray(parsed) && parsed.length > 0) {
          setColumnOrder(parsed)
        }
      }
    } catch {
      // Ignore parse or storage read errors
    }
    setHydratedOrderStorageKey(effectiveOrderStorageKey)
  }, [effectiveOrderStorageKey])

  // Persist column order changes to localStorage
  React.useEffect(() => {
    if (
      !effectiveOrderStorageKey ||
      hydratedOrderStorageKey !== effectiveOrderStorageKey
    )
      return
    try {
      if (columnOrder.length > 0) {
        window.localStorage.setItem(
          effectiveOrderStorageKey,
          JSON.stringify(columnOrder)
        )
      } else {
        window.localStorage.removeItem(effectiveOrderStorageKey)
      }
    } catch {
      // Ignore storage write errors
    }
  }, [columnOrder, effectiveOrderStorageKey, hydratedOrderStorageKey])

  function onColumnOrderChange(updater: Updater<ColumnOrderState>) {
    setColumnOrder((old) => functionalUpdate(updater, old))
    props.onColumnOrderChange?.(updater)
  }

  const [expanded, setExpanded] = React.useState<ExpandedState>(
    () => initialTableState?.expanded ?? {}
  )

  function onExpandedChange(updater: Updater<ExpandedState>) {
    setExpanded((old) => functionalUpdate(updater, old))
    props.onExpandedChange?.(updater)
  }

  const table = useTable(
    {
      ...props,
      features: dataTableFeatures,
      columns,
      initialState: initialTableState,
      pageCount: isServer ? pageCount : undefined,
      state: {
        pagination,
        sorting,
        columnFilters,
        joinOperator,
        columnVisibility: resolvedColumnVisibility,
        columnOrder,
        expanded,
      },
      onPaginationChange,
      onSortingChange,
      onColumnFiltersChange,
      onJoinOperatorChange,
      onColumnVisibilityChange,
      onColumnOrderChange,
      onExpandedChange,
      manualPagination: isServer,
      manualSorting: isServer,
      manualFiltering: isServer,
    },
    (state) => ({
      columnFilters: state.columnFilters,
      joinOperator: state.joinOperator,
      pagination: state.pagination,
      sorting: state.sorting,
      columnVisibility: state.columnVisibility,
      columnOrder: state.columnOrder,
      expanded: state.expanded,
    })
  )

  return React.useMemo(() => ({ table }), [table])
}

function subscribeToHistory(onChange: () => void) {
  window.addEventListener('popstate', onChange)
  return () => window.removeEventListener('popstate', onChange)
}

function getLocationSearch() {
  return window.location.search
}

function getServerLocationSearch() {
  return ''
}

export { useDataTable, type UseDataTableProps }
