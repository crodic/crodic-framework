import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import i18n from '@/i18n'
import type { ColumnDef, RowData } from '@/types/table'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NuqsTestingAdapter } from 'nuqs/adapters/testing'
import { MemoryRouter } from 'react-router'
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import http from '@/lib/http'
import { useDataTable } from '@/hooks/use-data-table'
import { getAdminsTableColumns } from '@/pages/admins/columns'
import { adminSchema } from '@/pages/admins/schema'
import { getRegionsTableColumns } from '@/pages/locations/columns/regions-columns'
import { getRolesTableColumns } from '@/pages/roles/columns'
import { roleSchema } from '@/pages/roles/schema'
import { getTagsTableColumns } from '@/pages/tags/columns'
import { tagSummarySchema } from '@/pages/tags/schema'
import { DataTable } from './data-table'

const auth = vi.hoisted(() => ({
  id: '1',
  ability: { can: vi.fn((_action: string) => true) },
}))
vi.mock('@/stores/auth-store', () => ({
  useAuthStore: (selector: (state: typeof auth) => unknown) => selector(auth),
}))
vi.mock('@/lib/http', () => ({ default: { delete: vi.fn(), post: vi.fn() } }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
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
  vi.clearAllMocks()
  auth.ability.can.mockReturnValue(true)
  vi.mocked(http.delete).mockResolvedValue({ data: undefined })
  await i18n.changeLanguage('en')
})
function setup<T extends RowData>(columns: ColumnDef<T>[], row: T) {
  const actions = columns.filter((column) => column.id === 'actions')
  expect(actions).toHaveLength(1)
  const data = [row]
  function Demo() {
    const { table } = useDataTable({
      mode: 'client',
      columns: actions,
      data,
      enableVisibilityPersistence: false,
      enableOrderPersistence: false,
    })
    return <DataTable table={table} />
  }
  render(
    <MemoryRouter>
      <NuqsTestingAdapter hasMemory>
        <QueryClientProvider
          client={
            new QueryClient({ defaultOptions: { mutations: { retry: false } } })
          }
        >
          <Demo />
        </QueryClientProvider>
      </NuqsTestingAdapter>
    </MemoryRouter>
  )
  return userEvent.setup()
}
const open = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(
    screen.getByRole('button', { name: 'Open actions for row 1' })
  )
}
const role = (isSystem = false) =>
  roleSchema.parse({
    id: '10',
    name: 'Editor',
    description: null,
    isSystem,
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
  })
const admin = (id = '2', deletedAt: string | null = null, canDelete = true) =>
  adminSchema.parse({
    id,
    email: 'admin@example.com',
    firstName: 'Admin',
    lastName: 'User',
    fullName: 'Admin User',
    phone: null,
    birthday: null,
    verifiedAt: true,
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
    deletedAt,
    capabilities: {
      update: true,
      delete: canDelete,
      assignRoles: false,
      delegateRoles: false,
    },
  })

describe('shared dropdown actions column', () => {
  it('shows the Actions header and keeps confirmation open after the menu closes', async () => {
    const user = setup(getRolesTableColumns(), role())
    expect(screen.getByRole('columnheader', { name: 'Actions' })).toBeVisible()
    expect(
      screen.queryByRole('button', { name: 'Delete role' })
    ).not.toBeInTheDocument()
    await open(user)
    await user.click(screen.getByRole('menuitem', { name: 'Delete' }))
    await waitFor(() =>
      expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    )
    expect(screen.getByRole('alertdialog')).toBeVisible()
    expect(http.delete).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(http.delete).not.toHaveBeenCalled()
    await open(user)
    await user.click(screen.getByRole('menuitem', { name: 'Delete' }))
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    await waitFor(() =>
      expect(http.delete).toHaveBeenCalledWith('/admin/roles/10')
    )
  })

  it('keeps protected role actions disabled', async () => {
    const user = setup(getRolesTableColumns(), role(true))
    await open(user)
    for (const name of ['Edit', 'Delete'])
      expect(screen.getByRole('menuitem', { name })).toHaveAttribute(
        'aria-disabled',
        'true'
      )
  })

  it('keeps self-edit and self-delete disabled for the current admin', async () => {
    const user = setup(getAdminsTableColumns({}), admin('1'))
    await open(user)
    for (const name of ['Edit', 'Delete'])
      expect(screen.getByRole('menuitem', { name })).toHaveAttribute(
        'aria-disabled',
        'true'
      )
  })

  it('opens permanent deletion from trash without losing its confirmation state', async () => {
    const user = setup(getAdminsTableColumns({}), admin('2', '2026-01-01'))
    await open(user)
    await user.click(
      screen.getByRole('menuitem', {
        name: i18n.t('adminUsers.actions.hardDelete'),
      })
    )
    await waitFor(() =>
      expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    )
    expect(screen.getByRole('alertdialog')).toBeVisible()
    expect(http.delete).not.toHaveBeenCalled()
    await user.click(
      screen.getByRole('button', {
        name: i18n.t('adminUsers.deleteDialog.hardConfirm'),
      })
    )
    await waitFor(() =>
      expect(http.delete).toHaveBeenCalledWith('/admin-users/2/permanent')
    )
  })

  it('keeps restore available while hiding permanent deletion without delete permission', async () => {
    auth.ability.can.mockImplementation((action) => action === 'update')
    const user = setup(
      getAdminsTableColumns({}),
      admin('2', '2026-01-01', false)
    )
    await open(user)
    expect(
      screen.queryByRole('menuitem', {
        name: i18n.t('adminUsers.actions.hardDelete'),
      })
    ).not.toBeInTheDocument()
    await user.click(screen.getByRole('menuitem', { name: 'Restore' }))
    await waitFor(() =>
      expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    )
    expect(screen.getByRole('alertdialog')).toBeVisible()
    expect(http.post).not.toHaveBeenCalled()
  })

  it('uses server account scope even when the actor has broad ADMIN permissions', async () => {
    const row = admin('2', '2026-01-01')
    row.capabilities = {
      update: false,
      delete: false,
      assignRoles: false,
      delegateRoles: false,
    }
    const user = setup(getAdminsTableColumns({}), row)
    await open(user)
    expect(screen.getByRole('menuitem', { name: 'Restore' })).toHaveAttribute(
      'aria-disabled',
      'true'
    )
    expect(
      screen.queryByRole('menuitem', {
        name: i18n.t('adminUsers.actions.hardDelete'),
      })
    ).not.toBeInTheDocument()
  })

  it('passes the original record to location menu callbacks', async () => {
    const onEdit = vi.fn(),
      onDelete = vi.fn()
    const region = { id: '3', name: 'Asia' }
    const user = setup(getRegionsTableColumns({ onEdit, onDelete }), region)
    await open(user)
    await user.click(screen.getByRole('menuitem', { name: 'Edit' }))
    expect(onEdit).toHaveBeenCalledWith(region)
    expect(onDelete).not.toHaveBeenCalled()
  })

  it('does not expose merge or delete for system tags', async () => {
    const row = tagSummarySchema.parse({
      id: '1',
      slug: 'original',
      name: 'Original',
      category: 'system',
      safetyRating: 'safe',
      status: 'active',
      isOfficial: true,
      isSystem: true,
      usageCount: 0,
      trendingScore: 0,
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
    })
    const callbacks = {
      onViewStudio: vi.fn(),
      onEdit: vi.fn(),
      onMerge: vi.fn(),
      onDelete: vi.fn(),
    }
    const user = setup(getTagsTableColumns({ t: i18n.t, ...callbacks }), row)
    await open(user)
    expect(
      screen.queryByRole('menuitem', { name: 'Delete' })
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('menuitem', { name: /Merge/ })
    ).not.toBeInTheDocument()
    await user.click(screen.getByRole('menuitem', { name: 'Edit' }))
    expect(callbacks.onEdit).toHaveBeenCalledWith(row)
  })
})
