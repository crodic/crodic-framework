import { useTranslation } from 'react-i18next'
import { Navigate, useParams } from 'react-router'
import { useBreadcrumb } from '@/hooks/use-breadcrumb'
import DataLoader from '@/components/layout/data-loader'
import { Main } from '@/components/layout/main'
import { PageHeader } from '@/components/layout/page-shell'
import { NotFoundError } from '@/pages/errors/not-found-error'
import { useDataGetAdminEdit } from '../queries'
import { AdminEditForm } from './admin-edit-form'
import { AdminRoleAccess } from './admin-role-access'

export function PageAdminEdit() {
  const { t } = useTranslation()
  const params = useParams()
  const id = params.id as string

  const { data, isFetching } = useDataGetAdminEdit(id)

  const adminName = data?.fullName || data?.email || (id ? `#${id}` : '')

  useBreadcrumb([
    { title: t('navigation.management.admins', 'Admins'), href: '/admins' },
    { title: adminName, href: id ? `/admins/${id}/show` : undefined },
    { title: t('buttons.edit', 'Edit') },
  ])

  if (isFetching) return <DataLoader />

  if (!data) return <NotFoundError />

  if (
    data.deletedAt ||
    (!data.capabilities?.update &&
      !data.capabilities?.assignRoles &&
      !data.capabilities?.delegateRoles)
  ) {
    return <Navigate to='/errors/forbidden' replace />
  }

  return (
    <Main className='space-y-6'>
      {data.capabilities?.update ? (
        <AdminEditForm data={data} />
      ) : (
        <PageHeader
          title={t('adminUsers.edit.title')}
          description={adminName}
        />
      )}
      <AdminRoleAccess data={data} />
    </Main>
  )
}
