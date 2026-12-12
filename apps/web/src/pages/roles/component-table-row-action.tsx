import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Edit2Icon, Trash2Icon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth-store'
import { restApiErrorHandler } from '@/lib/rest-api-handler'
import {
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/components/ui/dropdown-menu'
import { DeleteAlertDialog } from '@/components/common/delete-alert-dialog'
import { apiDeleteRole } from './queries'
import { isProtectedRole, type RoleSchema } from './schema'

export default function ComponentTableRowActions({
  row,
}: {
  row: { original: RoleSchema }
}) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [isShowDeleteDialog, setIsShowDeleteDialog] = useState(false)

  const deleteRoleMutation = useMutation({
    mutationFn: apiDeleteRole,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['roles'],
      })
      toast.success('Role deleted successfully')
      setIsShowDeleteDialog(false)
    },
    onError: restApiErrorHandler,
  })

  const handleDelete = () => {
    if (isProtectedRole(row.original)) {
      toast.error('System roles cannot be deleted')
      return
    }

    deleteRoleMutation.mutate(row.original.id)
  }

  const canManageRoles = useAuthStore((s) => s.ability.can('manage', 'all'))
  const isProtected = isProtectedRole(row.original)

  return (
    <>
      <DropdownMenuContent align='end'>
        <DropdownMenuItem
          onSelect={() => navigate(`/roles/${row.original.id}/edit`)}
          disabled={isProtected || !canManageRoles}
        >
          <Edit2Icon className='size-4' aria-hidden='true' />
          {t('buttons.edit')}
        </DropdownMenuItem>
        <DropdownMenuItem
          variant='destructive'
          onSelect={() => setIsShowDeleteDialog(true)}
          disabled={isProtected || !canManageRoles}
        >
          <Trash2Icon className='size-4' aria-hidden='true' />
          {t('buttons.delete')}
        </DropdownMenuItem>
      </DropdownMenuContent>
      {isShowDeleteDialog && (
        <DeleteAlertDialog
          open={isShowDeleteDialog}
          onOpenChange={setIsShowDeleteDialog}
          handleDelete={handleDelete}
          isLoading={deleteRoleMutation.isPending}
        />
      )}
    </>
  )
}
