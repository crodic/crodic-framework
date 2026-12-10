import i18n from '@/i18n'
import type { ColumnDef } from '@/types/table'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NuqsTestingAdapter } from 'nuqs/adapters/testing'
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import { useDataTable } from '@/hooks/use-data-table'
import { Button } from '@/components/ui/button'
import { getAdminsTableColumns } from '@/pages/admins/columns'
import { adminSchema, type AdminSchema } from '@/pages/admins/schema'
import { DataTable } from './data-table'
import { DataTableExport } from './data-table-export'

const data = ['1', '2', '3'].map((id) =>
  adminSchema.parse({
    id,
    email: `admin${id}@example.com`,
    firstName: 'Admin',
    lastName: id,
    fullName: `Admin ${id}`,
    phone: null,
    birthday: null,
    verifiedAt: true,
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
  })
)
const columns: ColumnDef<AdminSchema>[] = [
  getAdminsTableColumns({})[0],
  { id: 'email', accessorKey: 'email', header: 'Email' },
]

beforeAll(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  )
})
afterAll(() => vi.unstubAllGlobals())
beforeEach(async () => {
  await i18n.changeLanguage('en')
})

function setup({ pageSize = 3, disableSecondRow = false } = {}) {
  const onOpenRow = vi.fn()
  function Demo() {
    const { table } = useDataTable({
      mode: 'client',
      columns,
      data,
      getRowId: (row) => row.id,
      initialState: { pagination: { pageIndex: 0, pageSize } },
      enableRowSelection: (row) => !disableSecondRow || row.id !== '2',
      enableVisibilityPersistence: false,
      enableOrderPersistence: false,
    })
    return (
      <>
        <DataTableExport table={table} />
        <DataTable table={table} onClickRowAction={onOpenRow} />
        <Button onClick={() => table.nextPage()}>Next test page</Button>
        <Button onClick={() => table.previousPage()}>Previous test page</Button>
        <table.Subscribe
          selector={(state) =>
            Object.values(state.rowSelection).filter(Boolean).length
          }
        >
          {(count) => <output aria-label='Selected count'>{count}</output>}
        </table.Subscribe>
      </>
    )
  }
  render(
    <NuqsTestingAdapter hasMemory>
      <Demo />
    </NuqsTestingAdapter>
  )
  return { user: userEvent.setup(), onOpenRow }
}
const all = () =>
  within(screen.getByRole('table')).getByRole('checkbox', {
    name: 'Select all',
  })
const rows = () =>
  within(screen.getByRole('table')).getAllByRole('checkbox', {
    name: 'Select row',
  })

describe('data table row selection', () => {
  it('keeps row checkboxes, partial header state and export counts in sync', async () => {
    const { user, onOpenRow } = setup()
    await user.click(all())
    expect(screen.getByLabelText('Selected count')).toHaveTextContent('3')
    for (const checkbox of rows()) expect(checkbox).toBeChecked()
    await user.click(rows()[0])
    expect(rows()[0]).not.toBeChecked()
    expect(rows()[1]).toBeChecked()
    expect(all()).toBePartiallyChecked()
    expect(screen.getByLabelText('Selected count')).toHaveTextContent('2')
    await user.click(screen.getByRole('button', { name: 'Export table data' }))
    expect(screen.getAllByText('selected (2)')).toHaveLength(2)
    expect(onOpenRow).not.toHaveBeenCalled()
  })

  it('updates individual row checks on mouse and keyboard interaction', async () => {
    const { user } = setup()
    await user.click(rows()[0])
    expect(rows()[0]).toBeChecked()
    expect(all()).toBePartiallyChecked()
    rows()[0].focus()
    await user.keyboard('[Space]')
    expect(rows()[0]).not.toBeChecked()
    expect(all()).not.toBeChecked()
    expect(screen.getByLabelText('Selected count')).toHaveTextContent('0')
  })

  it('selects only the current page and refreshes the header when pages change', async () => {
    const { user } = setup({ pageSize: 2 })
    await user.click(all())
    expect(screen.getByLabelText('Selected count')).toHaveTextContent('2')
    await user.click(screen.getByRole('button', { name: 'Next test page' }))
    expect(rows()).toHaveLength(1)
    expect(rows()[0]).not.toBeChecked()
    expect(all()).not.toBeChecked()
    await user.click(rows()[0])
    expect(all()).toBeChecked()
    expect(screen.getByLabelText('Selected count')).toHaveTextContent('3')
    await user.click(screen.getByRole('button', { name: 'Previous test page' }))
    for (const checkbox of rows()) expect(checkbox).toBeChecked()
    expect(all()).toBeChecked()
  })

  it('disables ineligible rows and excludes them from select all', async () => {
    const { user } = setup({ disableSecondRow: true })
    expect(rows()[1]).toBeDisabled()
    await user.click(all())
    expect(rows()[0]).toBeChecked()
    expect(rows()[1]).not.toBeChecked()
    expect(rows()[2]).toBeChecked()
    expect(screen.getByLabelText('Selected count')).toHaveTextContent('2')
  })
})
