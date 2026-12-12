import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Edit2Icon, RotateCcw, Trash2Icon } from 'lucide-react'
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
import { HardDeleteAccountDialog } from '@/components/common/hard-delete-account-button'
import { RestoreAlertDialog } from '@/components/common/restore-alert-dialog'
import { deleteAdmin, restoreAdmin } from './queries'
import { type AdminSchema } from './schema'

export default function ComponentTableRowActions({
  row,
}: {
  row: { original: AdminSchema }
}) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [isHardDeleteOpen, setIsHardDeleteOpen] = useState(false)
  const id = useAuthStore((s) => s.id)
  const canRestore = !!row.original.capabilities?.update
  const queryClient = useQueryClient()
  const [isShowDeleteDialog, setIsShowDeleteDialog] = useState(false)
  const [isShowRestoreDialog, setIsShowRestoreDialog] = useState(false)

  const isDeleted = Boolean(row.original.deletedAt)

  const deleteUserMutation = useMutation({
    mutationFn: deleteAdmin,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['admins'],
      })
      toast.success(
        t('adminUsers.messages.deleteSuccess', 'Admin deleted successfully')
      )
      setIsShowDeleteDialog(false)
    },
    onError: restApiErrorHandler,
  })

  const restoreAdminMutation = useMutation({
    mutationFn: restoreAdmin,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['admins'],
      })
      toast.success(
        t('adminUsers.messages.restoreSuccess', 'Admin restored successfully')
      )
      setIsShowRestoreDialog(false)
    },
    onError: restApiErrorHandler,
  })

  const handleDelete = (adminId: string) => {
    deleteUserMutation.mutate(adminId)
  }

  const handleRestore = (adminId: string) => {
    restoreAdminMutation.mutate(adminId)
  }

  const isSelf = row.original.id === id
  const canHardDelete = !!row.original.capabilities?.delete && !isSelf
  return (
    <>
      <DropdownMenuContent align='end'>
        {isDeleted ? (
          <>
            <DropdownMenuItem
              onSelect={() => setIsShowRestoreDialog(true)}
              disabled={!canRestore || restoreAdminMutation.isPending}
            >
              <RotateCcw className='size-4' aria-hidden='true' />
              {t('buttons.restore', 'Restore')}
            </DropdownMenuItem>
            {canHardDelete && (
              <DropdownMenuItem
                variant='destructive'
                onSelect={() => setIsHardDeleteOpen(true)}
              >
                <Trash2Icon className='size-4' aria-hidden='true' />
                {t('adminUsers.actions.hardDelete')}
              </DropdownMenuItem>
            )}
          </>
        ) : (
          <>
            <DropdownMenuItem
              onSelect={() => navigate(`/admins/${row.original.id}/edit`)}
              disabled={
                isSelf ||
                (!row.original.capabilities?.update &&
                  !row.original.capabilities?.assignRoles &&
                  !row.original.capabilities?.delegateRoles)
              }
            >
              <Edit2Icon className='size-4' aria-hidden='true' />
              {t('buttons.edit')}
            </DropdownMenuItem>
            <DropdownMenuItem
              variant='destructive'
              onSelect={() => setIsShowDeleteDialog(true)}
              disabled={isSelf || !row.original.capabilities?.delete}
            >
              <Trash2Icon className='size-4' aria-hidden='true' />
              {t('buttons.delete')}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
      {isShowDeleteDialog && (
        <DeleteAlertDialog
          open={isShowDeleteDialog}
          onOpenChange={setIsShowDeleteDialog}
          handleDelete={() => handleDelete(row.original.id)}
          isLoading={deleteUserMutation.isPending}
        />
      )}
      {isShowRestoreDialog && (
        <RestoreAlertDialog
          open={isShowRestoreDialog}
          onOpenChange={setIsShowRestoreDialog}
          handleRestore={() => handleRestore(row.original.id)}
          isLoading={restoreAdminMutation.isPending}
        />
      )}
      {isDeleted && (
        <HardDeleteAccountDialog
          id={row.original.id}
          subject='ADMIN'
          open={isHardDeleteOpen}
          onOpenChange={setIsHardDeleteOpen}
        />
      )}
    </>
  )
}
