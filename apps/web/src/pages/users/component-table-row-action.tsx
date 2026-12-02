import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  BadgeCheck,
  CheckCircle2,
  Crown,
  Edit2Icon,
  RotateCcw,
  Trash2Icon,
  UserCheck,
  UserX,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth-store'
import { restApiErrorHandler } from '@/lib/rest-api-handler'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { DeleteAlertDialog } from '@/components/common/delete-alert-dialog'
import { RestoreAlertDialog } from '@/components/common/restore-alert-dialog'
import {
  TableRowAction,
  TableRowActions,
} from '@/components/data-table/table-row-actions'
import {
  apiAdjustCosplayerLevel,
  apiDeleteUser,
  apiHandleCosplayerRequest,
  apiHardDeleteUser,
  apiRestoreUser,
  apiToggleCosplayerVerify,
  apiToggleVerifyUser,
} from './queries'
import { type UserSchema } from './schema'

export default function ComponentTableRowActions({
  row,
}: {
  row: { original: UserSchema }
}) {
  const { t } = useTranslation()
  const ability = useAuthStore((s) => s.ability)
  const canRestore =
    ability.can('update', 'USER') ||
    (ability as any).can('restore', 'USER') ||
    ability.can('manage', 'all')
  const queryClient = useQueryClient()
  const [isShowDeleteDialog, setIsShowDeleteDialog] = useState(false)
  const [isShowHardDeleteDialog, setIsShowHardDeleteDialog] = useState(false)
  const [isShowLevelDialog, setIsShowLevelDialog] = useState(false)
  const [levelMode, setLevelMode] = useState<'addExp' | 'setLevel'>('addExp')
  const [expInput, setExpInput] = useState('100')
  const [targetLevelInput, setTargetLevelInput] = useState(
    String(row.original.cosplayerProfile?.level ?? 1)
  )
  const [reasonInput, setReasonInput] = useState('')
  const [isShowRestoreDialog, setIsShowRestoreDialog] = useState(false)

  const isDeleted = Boolean(row.original.deletedAt)

  const toggleVerifyMutation = useMutation({
    mutationFn: apiToggleVerifyUser,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
      toast.success(
        t('users.messages.verifyToggleSuccess', 'Verification status updated')
      )
    },
    onError: restApiErrorHandler,
  })

  const toggleCosplayerVerifyMutation = useMutation({
    mutationFn: apiToggleCosplayerVerify,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
      toast.success(
        t(
          'users.messages.cosplayerVerifyToggleSuccess',
          'Cosplayer verification status updated'
        )
      )
    },
    onError: restApiErrorHandler,
  })

  const adjustLevelMutation = useMutation({
    mutationFn: apiAdjustCosplayerLevel,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
      setIsShowLevelDialog(false)
      setReasonInput('')
      toast.success(
        t(
          'users.messages.cosplayerLevelAdjusted',
          'Đã cập nhật EXP / Level cho Cosplayer'
        )
      )
    },
    onError: restApiErrorHandler,
  })

  const handleCosplayerRequestMutation = useMutation({
    mutationFn: apiHandleCosplayerRequest,
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
      toast.success(
        vars.approved
          ? t(
              'users.messages.cosplayerRequestApproved',
              'Đã phê duyệt người dùng trở thành Cosplayer'
            )
          : t(
              'users.messages.cosplayerRequestRejected',
              'Đã từ chối yêu cầu trở thành Cosplayer'
            )
      )
    },
    onError: restApiErrorHandler,
  })

  const deleteUserMutation = useMutation({
    mutationFn: apiDeleteUser,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['users'],
      })
      toast.success(
        t(
          'users.messages.softDeleteSuccess',
          'Đã đưa người dùng vào thùng rác thành công (có thể khôi phục trong 30 ngày)'
        )
      )
      setIsShowDeleteDialog(false)
    },
    onError: restApiErrorHandler,
  })

  const hardDeleteUserMutation = useMutation({
    mutationFn: apiHardDeleteUser,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['users'],
      })
      toast.success(
        t(
          'users.messages.hardDeleteSuccess',
          'Đã xóa vĩnh viễn người dùng và toàn bộ dữ liệu liên quan khỏi hệ thống'
        )
      )
      setIsShowHardDeleteDialog(false)
    },
    onError: restApiErrorHandler,
  })

  const restoreUserMutation = useMutation({
    mutationFn: apiRestoreUser,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['users'],
      })
      toast.success(
        t('users.messages.restoreSuccess', 'User restored successfully')
      )
      setIsShowRestoreDialog(false)
    },
    onError: restApiErrorHandler,
  })

  const handleDelete = (id: string) => {
    deleteUserMutation.mutate(id)
  }

  const handleHardDelete = (id: string) => {
    hardDeleteUserMutation.mutate(id)
  }

  const handleRestore = (id: string) => {
    restoreUserMutation.mutate(id)
  }

  if (isDeleted) {
    return (
      <TableRowActions>
        {isShowRestoreDialog && (
          <RestoreAlertDialog
            open={isShowRestoreDialog}
            onOpenChange={(open) => setIsShowRestoreDialog(open)}
            handleRestore={() => handleRestore(row.original.id)}
            isLoading={restoreUserMutation.isPending}
          />
        )}
        {isShowHardDeleteDialog && (
          <DeleteAlertDialog
            open={isShowHardDeleteDialog}
            onOpenChange={(open) => setIsShowHardDeleteDialog(open)}
            handleDelete={() => handleHardDelete(row.original.id)}
            isLoading={hardDeleteUserMutation.isPending}
            title={t(
              'users.deleteDialog.hardTitle',
              'Xóa vĩnh viễn người dùng?'
            )}
            description={t(
              'users.deleteDialog.hardDesc',
              'CẢNH BÁO NGUY HIỂM: Hành động này KHÔNG THỂ HOÀN TÁC! Toàn bộ tài khoản, hồ sơ Cosplayer, bài viết, bình luận, bộ sưu tập và toàn bộ dữ liệu của người dùng này sẽ bị xóa sạch hoàn toàn khỏi máy chủ ngay lập tức.'
            )}
            confirmText={t('users.deleteDialog.hardConfirm', 'Xóa vĩnh viễn')}
          />
        )}
        {canRestore ? (
          <TableRowAction
            label={
              <>
                {canRestore
                  ? t('buttons.restore', 'Restore')
                  : t(
                      'users.errors.noPermissionRestore',
                      'Bạn không có quyền khôi phục người dùng này. Vui lòng liên hệ Quản trị viên cấp cao.'
                    )}
              </>
            }
            icon={
              <RotateCcw
                size={16}
                aria-hidden='true'
                className='text-primary dark:text-primary'
              />
            }
            onSelect={() => setIsShowRestoreDialog(true)}
            disabled={restoreUserMutation.isPending}
          />
        ) : (
          <TableRowAction
            label={
              <>
                {canRestore
                  ? t('buttons.restore', 'Restore')
                  : t(
                      'users.errors.noPermissionRestore',
                      'Bạn không có quyền khôi phục người dùng này. Vui lòng liên hệ Quản trị viên cấp cao.'
                    )}
              </>
            }
            icon={
              <RotateCcw
                size={16}
                aria-hidden='true'
                className='text-muted-foreground'
              />
            }
            disabled={true}
          />
        )}
        <TableRowAction
          label={<>{t('users.actions.hardDelete', 'Xóa vĩnh viễn')}</>}
          icon={
            <Trash2Icon
              size={16}
              aria-hidden='true'
              className='text-destructive hover:bg-destructive/10'
            />
          }
          onSelect={() => setIsShowHardDeleteDialog(true)}
          disabled={hardDeleteUserMutation.isPending}
        />
      </TableRowActions>
    )
  }

  return (
    <TableRowActions>
      {isShowDeleteDialog && (
        <DeleteAlertDialog
          open={isShowDeleteDialog}
          onOpenChange={(open) => setIsShowDeleteDialog(open)}
          handleDelete={() => handleDelete(row.original.id)}
          isLoading={deleteUserMutation.isPending}
          title={t(
            'users.deleteDialog.softTitle',
            'Đưa người dùng vào thùng rác?'
          )}
          description={t(
            'users.deleteDialog.softDesc',
            'Tài khoản người dùng sẽ bị vô hiệu hóa và chuyển vào thùng rác. Toàn bộ bài viết, bộ ảnh và hồ sơ Cosplayer sẽ tạm ẩn. Hệ thống sẽ tự động xóa vĩnh viễn sau 30 ngày nếu không được khôi phục.'
          )}
          confirmText={t('users.deleteDialog.softConfirm', 'Đưa vào thùng rác')}
        />
      )}
      {isShowLevelDialog && row.original.cosplayerProfile && (
        <Dialog open={isShowLevelDialog} onOpenChange={setIsShowLevelDialog}>
          <DialogContent className='sm:max-w-[420px]'>
            <DialogHeader>
              <DialogTitle>
                {t('users.levelDialog.title', 'Điều chỉnh Level / EXP')}
              </DialogTitle>
              <DialogDescription>
                {row.original.cosplayerProfile.displayName} — Lv.
                {row.original.cosplayerProfile.level ?? 1} (
                {row.original.cosplayerProfile.exp ?? 0} EXP)
              </DialogDescription>
            </DialogHeader>
            <div className='space-y-4 py-2'>
              <div className='flex gap-2'>
                <Button
                  type='button'
                  size='sm'
                  variant={levelMode === 'addExp' ? 'default' : 'outline'}
                  onClick={() => setLevelMode('addExp')}
                >
                  {t('users.levelDialog.addExpMode', 'Cộng / Trừ EXP')}
                </Button>
                <Button
                  type='button'
                  size='sm'
                  variant={levelMode === 'setLevel' ? 'default' : 'outline'}
                  onClick={() => setLevelMode('setLevel')}
                >
                  {t('users.levelDialog.setLevelMode', 'Đặt Level (1–10)')}
                </Button>
              </div>

              {levelMode === 'addExp' ? (
                <div className='space-y-2'>
                  <Label htmlFor='admin-add-exp'>
                    {t('users.levelDialog.expAmount', 'Số EXP cộng thêm')}
                  </Label>
                  <Input
                    id='admin-add-exp'
                    type='number'
                    value={expInput}
                    onChange={(e) => setExpInput(e.target.value)}
                  />
                  <div className='flex flex-wrap gap-1.5'>
                    {[50, 100, 300, 500, 1000].map((preset) => (
                      <Button
                        key={preset}
                        type='button'
                        size='sm'
                        variant='secondary'
                        onClick={() => setExpInput(String(preset))}
                      >
                        +{preset}
                      </Button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className='space-y-2'>
                  <Label htmlFor='admin-set-level'>
                    {t(
                      'users.levelDialog.targetLevel',
                      'Level mục tiêu (1–10)'
                    )}
                  </Label>
                  <Input
                    id='admin-set-level'
                    type='number'
                    min={1}
                    max={10}
                    value={targetLevelInput}
                    onChange={(e) => setTargetLevelInput(e.target.value)}
                  />
                </div>
              )}

              <div className='space-y-1.5'>
                <Label>
                  {t(
                    'users.levelDialog.milestones',
                    'Bảng mốc EXP theo Level (bấm để chọn nhanh Level)'
                  )}
                </Label>
                <div className='grid grid-cols-5 gap-1.5 text-center text-[11px]'>
                  {[
                    { level: 1, minExp: 0 },
                    { level: 2, minExp: 100 },
                    { level: 3, minExp: 300 },
                    { level: 4, minExp: 650 },
                    { level: 5, minExp: 1200 },
                    { level: 6, minExp: 2000 },
                    { level: 7, minExp: 3200 },
                    { level: 8, minExp: 5000 },
                    { level: 9, minExp: 7500 },
                    { level: 10, minExp: 11000 },
                  ].map((tier) => {
                    const isCurrent =
                      (row.original.cosplayerProfile?.level ?? 1) === tier.level
                    const isSelected =
                      levelMode === 'setLevel' &&
                      Number(targetLevelInput) === tier.level
                    return (
                      <button
                        key={tier.level}
                        type='button'
                        onClick={() => {
                          setLevelMode('setLevel')
                          setTargetLevelInput(String(tier.level))
                        }}
                        className={`rounded-md border px-1.5 py-1 transition-colors ${
                          isSelected
                            ? 'border-violet-500 bg-violet-500/15 font-bold text-violet-600 dark:text-violet-300'
                            : isCurrent
                              ? 'border-primary/50 bg-primary/10 font-semibold'
                              : 'border-border hover:bg-muted'
                        }`}
                      >
                        <div>Lv.{tier.level}</div>
                        <div className='text-muted-foreground text-[10px]'>
                          {tier.minExp.toLocaleString()}
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className='space-y-2'>
                <Label htmlFor='admin-level-reason'>
                  {t('users.levelDialog.reason', 'Lý do (tuỳ chọn)')}
                </Label>
                <Input
                  id='admin-level-reason'
                  placeholder='VD: Thưởng sự kiện cosplay...'
                  value={reasonInput}
                  onChange={(e) => setReasonInput(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type='button'
                variant='outline'
                onClick={() => setIsShowLevelDialog(false)}
              >
                {t('common.cancel', 'Hủy')}
              </Button>
              <Button
                type='button'
                disabled={adjustLevelMutation.isPending}
                onClick={() => {
                  if (levelMode === 'addExp') {
                    const addExp = Number(expInput)
                    if (!Number.isFinite(addExp) || addExp === 0) return
                    adjustLevelMutation.mutate({
                      id: row.original.id,
                      addExp: Math.trunc(addExp),
                      reason: reasonInput.trim() || undefined,
                    })
                  } else {
                    const setLevel = Math.min(
                      10,
                      Math.max(1, Math.floor(Number(targetLevelInput) || 1))
                    )
                    adjustLevelMutation.mutate({
                      id: row.original.id,
                      setLevel,
                      reason: reasonInput.trim() || undefined,
                    })
                  }
                }}
              >
                {t('common.save', 'Lưu')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
      <TableRowAction
        label={t('users.actions.edit', 'Edit user')}
        icon={<Edit2Icon className='text-primary size-4' aria-hidden='true' />}
        to={`/users/${row.original.id}/edit`}
      />
      <TableRowAction
        label={
          <>
            {row.original.verifiedAt
              ? t('users.actions.unverifyEmail', 'Hủy xác minh email')
              : t('users.actions.verifyEmail', 'Xác minh email')}
          </>
        }
        icon={
          <BadgeCheck
            className={`size-4 ${
              row.original.verifiedAt
                ? 'fill-primary text-primary dark:fill-primary'
                : 'text-muted-foreground'
            }`}
            aria-hidden='true'
          />
        }
        onSelect={() => toggleVerifyMutation.mutate(row.original.id)}
        disabled={toggleVerifyMutation.isPending}
      />
      {row.original.cosplayerProfile && (
        <>
          <TableRowAction
            label={
              <>
                {row.original.cosplayerProfile.isVerified
                  ? t(
                      'users.actions.unverifyCosplayer',
                      'Thu hồi tích xanh Cosplayer'
                    )
                  : t(
                      'users.actions.verifyCosplayer',
                      'Duyệt tích xanh Cosplayer'
                    )}
              </>
            }
            icon={
              <CheckCircle2
                className={`size-4 ${
                  row.original.cosplayerProfile.isVerified
                    ? 'fill-primary text-primary dark:fill-primary'
                    : 'text-muted-foreground'
                }`}
                aria-hidden='true'
              />
            }
            onSelect={() =>
              toggleCosplayerVerifyMutation.mutate(row.original.id)
            }
            disabled={toggleCosplayerVerifyMutation.isPending}
          />
          <TableRowAction
            label={
              <>{t('users.actions.adjustLevel', 'Điều chỉnh Level / EXP')}</>
            }
            icon={
              <Crown className='size-4 text-violet-500' aria-hidden='true' />
            }
            onSelect={() => {
              setTargetLevelInput(
                String(row.original.cosplayerProfile?.level ?? 1)
              )
              setIsShowLevelDialog(true)
            }}
          />
        </>
      )}
      {Boolean(
        row.original.cosplayerRequestPending ||
        (row.original.notifications?.cosplayerRoleRequested &&
          !row.original.cosplayerProfile?.isVerified)
      ) && (
        <>
          <TableRowAction
            label={
              <>{t('users.actions.approveCosplayer', 'Duyệt làm Cosplayer')}</>
            }
            icon={
              <UserCheck
                className='text-primary dark:text-primary size-4'
                aria-hidden='true'
              />
            }
            onSelect={() =>
              handleCosplayerRequestMutation.mutate({
                id: row.original.id,
                approved: true,
              })
            }
            disabled={handleCosplayerRequestMutation.isPending}
          />
          <TableRowAction
            label={
              <>
                {t(
                  'users.actions.rejectCosplayer',
                  'Từ chối yêu cầu Cosplayer'
                )}
              </>
            }
            icon={
              <UserX
                className='text-primary dark:text-primary size-4'
                aria-hidden='true'
              />
            }
            onSelect={() =>
              handleCosplayerRequestMutation.mutate({
                id: row.original.id,
                approved: false,
              })
            }
            disabled={handleCosplayerRequestMutation.isPending}
          />
        </>
      )}
      <TableRowAction
        label={<>{t('users.actions.softDelete', 'Đưa vào thùng rác')}</>}
        icon={
          <Trash2Icon className='text-destructive size-4' aria-hidden='true' />
        }
        onSelect={() => setIsShowDeleteDialog(true)}
      />
    </TableRowActions>
  )
}
