import { useCallback, useMemo } from 'react'
import { PlusIcon } from 'lucide-react'
import { parseAsString } from 'nuqs'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { useAuthStore } from '@/stores/auth-store'
import { useBreadcrumb } from '@/hooks/use-breadcrumb'
import {
  useResourceTable,
  type ResourceQueryBuilderFn,
} from '@/hooks/use-resource-table'
import { Button } from '@/components/ui/button'
import { DataTable } from '@/components/data-table/data-table'
import { DataTableToolbar } from '@/components/data-table/data-table-toolbar'
import { Main } from '@/components/layout/main'
import { PageHeader } from '@/components/layout/page-shell'
import { getRolesTableColumns } from './columns'
import { useDataRoleOverview } from './queries'
import { ColumnKey, type RoleSchema } from './schema'

const rolesFilterParsers = {
  name: parseAsString,
} as const

export function PageRoleOverview() {
  const canManageRoles = useAuthStore((s) => s.ability.can('manage', 'all'))
  const navigate = useNavigate()
  const { t } = useTranslation()

  useBreadcrumb([{ title: t('navigation.management.roles', 'Roles') }])

  const columns = useMemo(() => getRolesTableColumns(), [])

  const buildQuery: ResourceQueryBuilderFn<typeof rolesFilterParsers> =
    useCallback((builder, filter, search) => {
      builder.filter('name', filter.name)
      if (search) {
        builder.filter('search', search)
      }
    }, [])

  const { table, isFetching } = useResourceTable<
    RoleSchema,
    typeof rolesFilterParsers
  >({
    allowedSorts: [ColumnKey.name, ColumnKey.createdAt],
    filterParsers: rolesFilterParsers,
    queryHook: useDataRoleOverview,
    buildQuery,
    columns,
    initialColumnPinning: { end: ['actions'] },
    getRowId: (row) => row.id,
  })

  const handleRowClick = useCallback(
    (role: RoleSchema) => {
      navigate(`/roles/${role.id}/show`)
    },
    [navigate]
  )

  return (
    <Main className='flex flex-1 flex-col'>
      <PageHeader
        title={t('roles.overview.title')}
        description={t('roles.overview.description')}
        actions={
          <Button disabled={!canManageRoles} onClick={() => navigate('create')}>
            <PlusIcon className='size-4' aria-hidden='true' />
            {t('buttons.create')}
          </Button>
        }
      />
      <DataTable
        table={table}
        onClickRowAction={handleRowClick}
        isFetching={isFetching}
      >
        <DataTableToolbar table={table}></DataTableToolbar>
      </DataTable>
    </Main>
  )
}
