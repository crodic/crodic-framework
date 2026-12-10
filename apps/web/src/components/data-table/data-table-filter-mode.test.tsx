import * as React from 'react'
import i18n from '@/i18n'
import type { ColumnDef } from '@/types/table'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FileText } from 'lucide-react'
import { NuqsTestingAdapter } from 'nuqs/adapters/testing'
import { beforeEach, describe, expect, it } from 'vitest'
import { useDataTable } from '@/hooks/use-data-table'
import { DataTable, type DataTableFilterMode } from './data-table'
import { DataTableToolbar } from './data-table-toolbar'

const data = [{ name: 'Alpha' }, { name: 'Beta' }]
const columns: ColumnDef<{ name: string }>[] = [
  {
    id: 'name',
    accessorKey: 'name',
    header: 'Name',
    enableColumnFilter: true,
    meta: { label: 'Name', variant: 'text', icon: FileText },
  },
  {
    id: 'actions',
    header: 'Actions',
    size: 96,
    enableColumnFilter: false,
    meta: { variant: 'reset' },
  },
]

function Demo({
  mode,
  hideSort = false,
}: {
  mode: DataTableFilterMode
  hideSort?: boolean
}) {
  const [filterMode, setFilterMode] = React.useState(mode)
  const { table } = useDataTable({
    mode: 'client',
    data,
    columns,
    enableVisibilityPersistence: false,
    enableOrderPersistence: false,
  })
  return (
    <>
      <button onClick={() => setFilterMode('header')}>Use header</button>
      <DataTable table={table} filterMode={filterMode}>
        <DataTableToolbar
          table={table}
          hideSort={hideSort}
          hideExport
          hideViewOptions
        />
      </DataTable>
    </>
  )
}
function setup(mode: DataTableFilterMode, options = {}) {
  return render(
    <NuqsTestingAdapter hasMemory>
      <Demo mode={mode} {...options} />
    </NuqsTestingAdapter>
  )
}
beforeEach(async () => {
  await i18n.changeLanguage('en')
})

describe('data table filter modes', () => {
  it.each(['header', 'toolbar', 'menu', 'none'] as const)(
    'renders only the %s interface with one sort menu',
    (mode) => {
      const { container } = setup(mode)
      expect(screen.getAllByRole('button', { name: /^Sort/ })).toHaveLength(1)
      expect(
        container.querySelectorAll('[data-slot="data-table-toolbar"] input')
      ).toHaveLength(mode === 'toolbar' ? 1 : 0)
      expect(container.querySelectorAll('thead input')).toHaveLength(
        mode === 'header' ? 1 : 0
      )
      expect(screen.queryAllByRole('button', { name: /^Filter/ })).toHaveLength(
        mode === 'menu' ? 1 : 0
      )
    }
  )
  it('preserves active filters when switching placement and clears them with header reset', async () => {
    setup('toolbar')
    const user = userEvent.setup()
    await user.type(screen.getByRole('textbox'), 'Alpha')
    expect(screen.queryByText('Beta')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Use header' }))
    expect(screen.getByRole('textbox')).toHaveValue('Alpha')
    expect(screen.getByRole('textbox').closest('th')).not.toBeNull()
    await user.click(screen.getByRole('button', { name: 'Reset all filters' }))
    expect(screen.getByText('Beta')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Reset all filters' })
    ).toBeDisabled()
  })
  it('opens the advanced condition builder from menu mode', async () => {
    setup('menu')
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: /^Filter/ }))
    await user.click(screen.getByRole('button', { name: 'Add filter' }))
    expect(
      screen.getByRole('combobox', { name: 'Name filter operator' })
    ).toBeInTheDocument()
  })
  it('can hide the automatic sort menu', () => {
    setup('none', { hideSort: true })
    expect(
      screen.queryByRole('button', { name: /^Sort/ })
    ).not.toBeInTheDocument()
  })
  it('also renders header filters in the virtualized table', () => {
    const { container } = setup('header', { virtual: true })
    expect(
      within(container.querySelector('thead')!).getByRole('textbox')
    ).toBeInTheDocument()
  })
})

it('renders the configured icon beside the header text input', () => {
  setup('header')
  const input = screen.getByRole('textbox')
  const icon = input.parentElement?.querySelector('svg')
  expect(icon).toHaveAttribute('aria-hidden', 'true')
  expect(input).toHaveClass('ps-8')
})
