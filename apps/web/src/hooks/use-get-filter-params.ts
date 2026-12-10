import { type ColumnDef, type RowData } from '@/types/table'
import {
  parseAsInteger,
  parseAsString,
  type SingleParser,
  useQueryState,
  useQueryStates,
} from 'nuqs'
import { getSortingStateParser } from '@/lib/data-table-parsers'
import type { DataTableQueryKeys as QueryKeys } from '@/lib/data-table-types'

export type InferParser<T> = T extends SingleParser<infer R> ? R : never

export type InferParsers<T extends Record<string, SingleParser<any>>> = {
  [K in keyof T]?: InferParser<T[K]>
}

interface UseGetFilterParamsProps<
  TData extends RowData,
  TParsers extends Record<string, SingleParser<any>>,
> {
  allowedSorts?: string[]
  filterParsers: TParsers
  filterableColumns?: ColumnDef<TData>[]
  queryKeys?: Partial<QueryKeys>
}

export default function useGetFilterParams<
  TData extends RowData,
  TParsers extends Record<string, SingleParser<any>>,
>({
  allowedSorts = [],
  filterParsers,
  queryKeys,
}: UseGetFilterParamsProps<TData, TParsers>) {
  const pageKey = queryKeys?.page ?? 'page'
  const perPageKey = queryKeys?.perPage ?? 'perPage'
  const sortKey = queryKeys?.sort ?? 'sort'

  // pagination
  const [page] = useQueryState(pageKey, parseAsInteger.withDefault(1))
  const [perPage] = useQueryState(perPageKey, parseAsInteger.withDefault(10))
  const [searchBy] = useQueryState('searchBy', parseAsString.withDefault(''))
  const [search] = useQueryState('search', parseAsString.withDefault(''))

  // sorting
  const [sorting] = useQueryState(
    sortKey,
    getSortingStateParser(allowedSorts).withDefault([])
  )

  // filters (TYPE-SAFE)
  const [filterValues] = useQueryStates(filterParsers)

  return {
    page,
    perPage,
    sorting,
    filter: filterValues as InferParsers<TParsers>,
    searchBy,
    search,
  }
}
