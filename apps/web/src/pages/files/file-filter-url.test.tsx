import { act, renderHook, waitFor } from '@testing-library/react'
import { NuqsTestingAdapter } from 'nuqs/adapters/testing'
import { expect, it } from 'vitest'
import { useDataTable } from '@/hooks/use-data-table'
import { useFileQueryParams } from './use-file-query-params'

const columns = [
  {
    id: 'resource_type',
    accessorKey: 'resource_type',
    enableColumnFilter: true,
    meta: { variant: 'select' as const },
  },
  {
    id: 'status',
    accessorKey: 'status',
    enableColumnFilter: true,
    meta: { variant: 'select' as const },
  },
  {
    id: 'original_name',
    accessorKey: 'original_name',
    enableColumnFilter: true,
    meta: { variant: 'text' as const },
  },
  {
    id: 'createdAt',
    accessorKey: 'createdAt',
    enableColumnFilter: true,
    meta: { variant: 'dateRange' as const },
  },
]
function setup(searchParams = '?page=1&perPage=10&resource_type=video') {
  return renderHook(
    () => {
      const query = useFileQueryParams()
      const { table } = useDataTable({
        columns,
        data: [],
        mode: 'server',
        pageCount: 2,
        debounceMs: 1,
      })
      return { ...query, table }
    },
    {
      wrapper: ({ children }) => (
        <NuqsTestingAdapter searchParams={searchParams} hasMemory>
          {children}
        </NuqsTestingAdapter>
      ),
    }
  )
}

it('opens a video category URL and keeps category changes synchronized with the table', async () => {
  const { result } = setup()
  expect(result.current.filter.resource_type).toBe('video')
  expect(
    result.current.table.getColumn('resource_type')?.getFilterValue()
  ).toEqual(['video'])
  act(() => {
    void result.current.setFilterQuery({ resource_type: 'image' })
  })
  await waitFor(() =>
    expect(
      result.current.table.getColumn('resource_type')?.getFilterValue()
    ).toEqual(['image'])
  )
  expect(result.current.filter.resource_type).toBe('image')
  act(() => {
    result.current.table.getColumn('resource_type')?.setFilterValue(['raw'])
  })
  await waitFor(() => expect(result.current.filter.resource_type).toBe('raw'))
  act(() => {
    void result.current.setFilterQuery({ resource_type: null, mime: null })
  })
  await waitFor(() =>
    expect(result.current.table.getColumnFilterItems()).toEqual([])
  )
  expect(result.current.filter.resource_type).toBeUndefined()
})

it('preserves API filter types, search, pagination and sorting from existing links', async () => {
  const { result } = setup(
    '?page=2&perPage=20&sort=createdAt.desc&search=clip&resource_type=video&status=active&original_name=holiday&createdAt=2026-01-01,2026-01-31'
  )
  expect(result.current).toMatchObject({
    page: 2,
    perPage: 20,
    search: 'clip',
    sorting: [{ id: 'createdAt', desc: true }],
  })
  expect(result.current.filter).toEqual({
    resource_type: 'video',
    status: 'active',
    original_name: 'holiday',
    createdAt: [
      new Date(2026, 0, 1).getTime(),
      new Date(2026, 0, 31).getTime(),
    ],
  })
  act(() => {
    result.current.table.getColumn('status')?.setFilterValue(['inactive'])
  })
  await waitFor(() => expect(result.current.filter.status).toBe('inactive'))
  expect(result.current.filter.resource_type).toBe('video')
  act(() => {
    result.current.table.resetColumnFilters(true)
  })
  await waitFor(() => expect(result.current.filter).toEqual({}))
})
