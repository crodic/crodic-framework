import type { ReactNode } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import {
  act,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react'
import { parseAsArrayOf, parseAsInteger, parseAsString } from 'nuqs'
import { NuqsTestingAdapter } from 'nuqs/adapters/testing'
import { describe, expect, expectTypeOf, it } from 'vitest'
import type { DataTableFeatures } from '@/lib/data-table-features'
import { parseColumnFilter } from '@/lib/data-table-parsers'
import { DataTable } from '@/components/data-table/data-table'
import { DataTableToolbar } from '@/components/data-table/data-table-toolbar'
import {
  parseFilters,
  useResourceTable,
  type ResourceQueryBuilderFn,
} from './use-resource-table'

const columns: ColumnDef<DataTableFeatures, { id: string; status: string }>[] =
  [
    {
      id: 'status',
      accessorKey: 'status',
      meta: { variant: 'select' },
      enableColumnFilter: true,
    },
  ]
const response = {
  data: { data: [{ id: '2', status: 'active' }], meta: { totalPages: 3 } },
  isFetching: false,
}
function setup(searchParams = '') {
  return renderHook(
    () =>
      useResourceTable({
        columns,
        filterParsers: { status: parseAsString },
        queryHook: () => response,
        debounceMs: 1,
        initialState: { columnFilters: [{ id: 'status', value: ['active'] }] },
        buildQuery: (builder, filter) =>
          builder.filterTrashed(
            filter.status === 'deleted' ? 'only' : 'without'
          ),
      }),
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <NuqsTestingAdapter searchParams={searchParams} hasMemory>
          {children}
        </NuqsTestingAdapter>
      ),
    }
  )
}

describe('v2 resource table', () => {
  it('uses initial filters for the first server request and renders fetched records', () => {
    const { result } = setup()
    expect(result.current.queryParams.filter).toMatchObject({
      trashed: 'without',
    })
    expect(result.current.table.getColumn('status')?.getFilterValue()).toEqual([
      'active',
    ])
    expect(result.current.table.getRowModel().rows[0]?.original.id).toBe('2')
    expect(result.current.table.getPageCount()).toBe(3)
  })
  it('prioritizes URL filters and allows clearing the initial filter', async () => {
    const { result } = setup('?status=deleted')
    expect(result.current.queryParams.filter).toMatchObject({ trashed: 'only' })
    act(() => result.current.table.resetColumnFilters(true))
    await waitFor(() =>
      expect(result.current.table.getColumnFilterItems()).toEqual([])
    )
  })
})

it('renders the registry table with toolbar filters and server rows', () => {
  function Demo() {
    const { table } = useResourceTable({
      columns,
      filterParsers: { status: parseAsString },
      queryHook: () => response,
      initialState: { columnFilters: [{ id: 'status', value: ['active'] }] },
      buildQuery: () => {},
    })
    return (
      <DataTable table={table}>
        <DataTableToolbar table={table} />
      </DataTable>
    )
  }
  const { container } = render(
    <NuqsTestingAdapter hasMemory>
      <Demo />
    </NuqsTestingAdapter>
  )
  expect(screen.getByRole('table')).toBeInTheDocument()
  expect(
    screen.getByRole('button', { name: 'Reset filters' })
  ).toBeInTheDocument()
  expect(
    container.querySelector('[data-slot="data-table-filter-row"]')
  ).toBeNull()
})

it.each(['status.desc', JSON.stringify([{ id: 'status', desc: true }])])(
  'preserves pagination, sorting and search from links using %s',
  (sort) => {
    const { result } = setup(
      `?page=2&perPage=20&sort=${encodeURIComponent(sort)}&search=alex`
    )
    expect(result.current.queryParams).toMatchObject({
      page: 2,
      limit: 20,
      sort: '-status',
      q: 'alex',
    })
  }
)

it('keeps scalar, array and date filters typed as their v1 parsers', () => {
  const parsers = {
    status: parseAsString,
    roles: parseAsArrayOf(parseAsString, ','),
    createdAt: parseAsArrayOf(parseAsInteger, ','),
  }
  const filter = parseFilters(parsers, [
    parseColumnFilter('status', 'select', 'active'),
    parseColumnFilter('roles', 'multiSelect', '1,2'),
    parseColumnFilter('createdAt', 'dateRange', '2026-01-01,2026-01-31'),
  ])
  expectTypeOf(filter.status).toEqualTypeOf<string | undefined>()
  expectTypeOf(filter.roles).toEqualTypeOf<string[] | undefined>()
  expectTypeOf(filter.createdAt).toEqualTypeOf<number[] | undefined>()
  expect(filter.status).toBe('active')
  expect(filter.roles).toEqual(['1', '2'])
  expect(filter.createdAt).toEqual([
    new Date(2026, 0, 1).getTime(),
    new Date(2026, 0, 31).getTime(),
  ])
  const buildQuery: ResourceQueryBuilderFn<typeof parsers> = (
    builder,
    values
  ) => {
    builder.filter('roles.id', values.roles).filter('status', values.status)
  }
  expectTypeOf(buildQuery).toBeFunction()
})
