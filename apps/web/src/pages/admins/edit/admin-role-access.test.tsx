import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { RoleSchema } from '@/pages/roles/schema'
import { apiAssignAdminRoles, apiDelegateAdminRoles } from '../queries'
import type { AdminSchema } from '../schema'
import { AdminRoleAccess } from './admin-role-access'

const roles = vi.hoisted(() => [
  { id: '1', name: 'Development', permissions: [] },
  { id: '2', name: 'Management', permissions: [] },
  { id: '3', name: 'SUPER ADMIN', permissions: ['manage:all'] },
])
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}))
vi.mock('../queries', () => ({
  apiAssignAdminRoles: vi.fn().mockResolvedValue({}),
  apiDelegateAdminRoles: vi.fn().mockResolvedValue({}),
  useDataAssignableRoleOptions: () => ({
    data: roles,
    isLoading: false,
    isError: false,
  }),
}))
vi.mock('@/pages/roles/queries', () => ({
  useDataRoleFormOptions: () => ({
    data: roles,
    isLoading: false,
    isError: false,
  }),
}))
vi.mock('@/components/forms/auto-complete-select-control', () => ({
  default: ({
    options,
    value,
    onChange,
    inputId,
    name,
  }: {
    options: { id: string; name: string }[]
    value: string[]
    onChange: (values: string[]) => void
    inputId: string
    name: string
  }) => (
    <select
      multiple
      id={inputId}
      name={name}
      value={value}
      onChange={(event) =>
        onChange(
          Array.from(event.target.selectedOptions, (option) => option.value)
        )
      }
    >
      {options.map((role) => (
        <option key={role.id} value={role.id}>
          {role.name}
        </option>
      ))}
    </select>
  ),
}))

function show(
  capabilities = {
    update: true,
    delete: false,
    assignRoles: true,
    delegateRoles: true,
  }
) {
  const data = {
    id: '10',
    roleIds: ['1'],
    assignableRoles: [roles[1] as RoleSchema],
    capabilities,
  } as AdminSchema
  return render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { mutations: { retry: false } } })
      }
    >
      <AdminRoleAccess data={data} />
    </QueryClientProvider>
  )
}

describe('separate role membership and delegation controls', () => {
  beforeEach(() => vi.clearAllMocks())

  it('shows membership and delegation independently and excludes SUPER from delegation', () => {
    show()
    const membership = screen.getByLabelText(
      'adminUsers.authorization.membershipTitle'
    )
    const delegation = screen.getByLabelText(
      'adminUsers.authorization.delegationTitle'
    )
    expect(membership).toHaveValue(['1'])
    expect(delegation).toHaveValue(['2'])
    expect(
      within(delegation).queryByRole('option', { name: 'SUPER ADMIN' })
    ).not.toBeInTheDocument()
  })

  it('revokes all delegation without modifying membership', async () => {
    show()
    const delegation = screen.getByLabelText(
      'adminUsers.authorization.delegationTitle'
    ) as HTMLSelectElement
    for (const option of delegation.options) option.selected = false
    fireEvent.change(delegation)
    const form = delegation.closest('form')!
    fireEvent.click(within(form).getByRole('button', { name: 'buttons.save' }))
    await waitFor(() =>
      expect(apiDelegateAdminRoles).toHaveBeenCalledWith('10', [])
    )
    expect(apiAssignAdminRoles).not.toHaveBeenCalled()
    expect(
      screen.getByLabelText('adminUsers.authorization.membershipTitle')
    ).toHaveValue(['1'])
  })

  it('does not expose delegation configuration to an ordinary admin', () => {
    show({
      update: true,
      delete: false,
      assignRoles: true,
      delegateRoles: false,
    })
    expect(
      screen.getByLabelText('adminUsers.authorization.membershipTitle')
    ).toBeInTheDocument()
    expect(
      screen.queryByLabelText('adminUsers.authorization.delegationTitle')
    ).not.toBeInTheDocument()
  })
})
