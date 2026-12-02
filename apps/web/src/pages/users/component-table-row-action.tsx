import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Award,
  BadgeCheck,
  CheckCircle2,
  Crown,
  Edit2Icon,
  RotateCcw,
  Trash2,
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
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { DeleteAlertDialog } from '@/components/common/delete-alert-dialog'
import { RestoreAlertDialog } from '@/components/common/restore-alert-dialog'
import {
  TableRowAction,
  TableRowActions,
} from '@/components/data-table/table-row-actions'
import { AdminFramePreview } from '../cosplayer-levels/frame-preview'
import {
  apiGetCosplayerLevelConfig,
  apiGetUserGrantedFrames,
  apiGrantFrameToUser,
  apiRevokeFrameFromUser,
} from '../cosplayer-levels/queries'
import {
  adjustLevelFormSchema,
  grantUserFrameFormSchema,
  type AdjustLevelFormValues,
  type GrantUserFrameFormValues,
} from '../cosplayer-levels/schema'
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
  const [isShowGrantFrameDialog, setIsShowGrantFrameDialog] = useState(false)
  const [isShowRestoreDialog, setIsShowRestoreDialog] = useState(false)

  const adjustLevelForm = useForm<AdjustLevelFormValues>({
    resolver: zodResolver(adjustLevelFormSchema),
    defaultValues: {
      mode: 'addExp',
      addExp: 100,
      setLevel: row.original.cosplayerProfile?.level ?? 1,
      reason: '',
    },
  })

  const grantFrameForm = useForm<GrantUserFrameFormValues>({
    resolver: zodResolver(grantUserFrameFormSchema),
    defaultValues: {
      frameCode: '',
      source: 'event',
      note: '',
    },
  })

  const levelMode = adjustLevelForm.watch('mode')
  const watchedSetLevel = adjustLevelForm.watch('setLevel')

  const { data: levelConfigData } = useQuery({
    queryKey: ['admin-cosplayer-level-config'],
    queryFn: apiGetCosplayerLevelConfig,
    enabled: isShowGrantFrameDialog,
  })

  const { data: grantedFrames = [] } = useQuery({
    queryKey: ['admin-user-granted-frames', row.original.id],
    queryFn: () => apiGetUserGrantedFrames(row.original.id),
    enabled: isShowGrantFrameDialog,
  })

  const grantFrameMutation = useMutation({
    mutationFn: (payload: Parameters<typeof apiGrantFrameToUser>[1]) =>
      apiGrantFrameToUser(row.original.id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['admin-user-granted-frames', row.original.id],
      })
      grantFrameForm.reset({ frameCode: '', source: 'event', note: '' })
      toast.success(t('users.messages.frameGranted'))
    },
    onError: restApiErrorHandler,
  })

  const revokeFrameMutation = useMutation({
    mutationFn: (frameCode: string) =>
      apiRevokeFrameFromUser(row.original.id, frameCode),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['admin-user-granted-frames', row.original.id],
      })
      toast.success(t('users.messages.frameRevoked'))
    },
    onError: restApiErrorHandler,
  })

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
      adjustLevelForm.reset()
      toast.success(t('users.messages.cosplayerLevelAdjusted'))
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
              <DialogTitle>{t('users.levelDialog.title')}</DialogTitle>
              <DialogDescription>
                {row.original.cosplayerProfile.displayName} — Lv.
                {row.original.cosplayerProfile.level ?? 1} (
                {row.original.cosplayerProfile.exp ?? 0} EXP)
              </DialogDescription>
            </DialogHeader>
            <Form {...adjustLevelForm}>
              <form
                onSubmit={adjustLevelForm.handleSubmit((values) => {
                  if (values.mode === 'addExp') {
                    adjustLevelMutation.mutate({
                      id: row.original.id,
                      addExp: values.addExp,
                      reason: values.reason?.trim() || undefined,
                    })
                  } else {
                    adjustLevelMutation.mutate({
                      id: row.original.id,
                      setLevel: values.setLevel,
                      reason: values.reason?.trim() || undefined,
                    })
                  }
                })}
                className='space-y-4 py-2'
              >
                <div className='flex gap-2'>
                  <Button
                    type='button'
                    size='sm'
                    variant={levelMode === 'addExp' ? 'default' : 'outline'}
                    onClick={() => adjustLevelForm.setValue('mode', 'addExp')}
                  >
                    {t('users.levelDialog.addExpMode')}
                  </Button>
                  <Button
                    type='button'
                    size='sm'
                    variant={levelMode === 'setLevel' ? 'default' : 'outline'}
                    onClick={() => adjustLevelForm.setValue('mode', 'setLevel')}
                  >
                    {t('users.levelDialog.setLevelMode')}
                  </Button>
                </div>

                {levelMode === 'addExp' ? (
                  <FormField
                    control={adjustLevelForm.control}
                    name='addExp'
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>
                          {t('users.levelDialog.expAmount')}
                        </FormLabel>
                        <FormControl>
                          <Input
                            type='number'
                            value={field.value}
                            onChange={(e) =>
                              field.onChange(
                                Math.trunc(Number(e.target.value) || 0)
                              )
                            }
                          />
                        </FormControl>
                        <div className='flex flex-wrap gap-1.5 pt-1'>
                          {[50, 100, 300, 500, 1000].map((preset) => (
                            <Button
                              key={preset}
                              type='button'
                              size='sm'
                              variant='secondary'
                              onClick={() => field.onChange(preset)}
                            >
                              +{preset}
                            </Button>
                          ))}
                        </div>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ) : (
                  <FormField
                    control={adjustLevelForm.control}
                    name='setLevel'
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>
                          {t('users.levelDialog.targetLevel')}
                        </FormLabel>
                        <FormControl>
                          <Input
                            type='number'
                            min={1}
                            max={50}
                            value={field.value}
                            onChange={(e) =>
                              field.onChange(
                                Math.min(
                                  50,
                                  Math.max(
                                    1,
                                    Math.floor(Number(e.target.value) || 1)
                                  )
                                )
                              )
                            }
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}

                <div className='space-y-1.5'>
                  <Label>{t('users.levelDialog.milestones')}</Label>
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
                        (row.original.cosplayerProfile?.level ?? 1) ===
                        tier.level
                      const isSelected =
                        levelMode === 'setLevel' &&
                        watchedSetLevel === tier.level
                      return (
                        <button
                          key={tier.level}
                          type='button'
                          onClick={() => {
                            adjustLevelForm.setValue('mode', 'setLevel')
                            adjustLevelForm.setValue('setLevel', tier.level)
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

                <FormField
                  control={adjustLevelForm.control}
                  name='reason'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('users.levelDialog.reason')}</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          placeholder={t('users.levelDialog.reasonPlaceholder')}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <DialogFooter>
                  <Button
                    type='button'
                    variant='outline'
                    onClick={() => setIsShowLevelDialog(false)}
                  >
                    {t('common.cancel', 'Cancel')}
                  </Button>
                  <Button
                    type='submit'
                    disabled={adjustLevelMutation.isPending}
                  >
                    {t('common.save', 'Save')}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      )}
      {isShowGrantFrameDialog && row.original.cosplayerProfile && (
        <Dialog
          open={isShowGrantFrameDialog}
          onOpenChange={setIsShowGrantFrameDialog}
        >
          <DialogContent className='sm:max-w-[480px]'>
            <DialogHeader>
              <DialogTitle>{t('users.grantFrameDialog.title')}</DialogTitle>
              <DialogDescription>
                {t('users.grantFrameDialog.description', {
                  name: row.original.cosplayerProfile.displayName,
                })}
              </DialogDescription>
            </DialogHeader>
            <Form {...grantFrameForm}>
              <form
                onSubmit={grantFrameForm.handleSubmit((values) => {
                  const selected = (levelConfigData?.frames ?? []).find(
                    (f) => f.code === values.frameCode
                  )
                  grantFrameMutation.mutate({
                    frameId: selected?.id,
                    frameCode: values.frameCode,
                    source: values.source,
                    note: values.note?.trim() || null,
                  })
                })}
                className='space-y-4 py-2'
              >
                <FormField
                  control={grantFrameForm.control}
                  name='frameCode'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t('users.grantFrameDialog.selectFrame')}
                      </FormLabel>
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue
                              placeholder={t(
                                'users.grantFrameDialog.selectFrame'
                              )}
                            />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {(levelConfigData?.frames ?? []).map((f) => (
                            <SelectItem key={f.code} value={f.code}>
                              {f.name} ({f.code})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className='grid grid-cols-2 gap-3'>
                  <FormField
                    control={grantFrameForm.control}
                    name='source'
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>
                          {t('users.grantFrameDialog.source')}
                        </FormLabel>
                        <Select
                          value={field.value}
                          onValueChange={field.onChange}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value='event'>
                              {t('users.grantFrameDialog.sourceEvent')}
                            </SelectItem>
                            <SelectItem value='admin'>
                              {t('users.grantFrameDialog.sourceAdmin')}
                            </SelectItem>
                            <SelectItem value='achievement'>
                              {t('users.grantFrameDialog.sourceAchievement')}
                            </SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={grantFrameForm.control}
                    name='note'
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>
                          {t('users.grantFrameDialog.note')}
                        </FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            placeholder={t(
                              'users.grantFrameDialog.notePlaceholder'
                            )}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <Button
                  type='submit'
                  className='w-full'
                  disabled={grantFrameMutation.isPending}
                >
                  {t('users.grantFrameDialog.grantBtn')}
                </Button>

                <div className='space-y-2 border-t pt-3'>
                  <Label>{t('users.grantFrameDialog.grantedList')}</Label>
                  {grantedFrames.length === 0 ? (
                    <p className='text-muted-foreground text-xs'>
                      {t('users.grantFrameDialog.noGranted')}
                    </p>
                  ) : (
                    <div className='max-h-48 space-y-2 overflow-y-auto'>
                      {grantedFrames.map((item) => {
                        const frameMeta = (levelConfigData?.frames ?? []).find(
                          (f) => f.code === item.frameCode
                        )
                        return (
                          <div
                            key={item.id}
                            className='flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs'
                          >
                            <div className='flex min-w-0 items-center gap-2'>
                              <AdminFramePreview
                                svgPreset={frameMeta?.svgPreset}
                                imageUrl={frameMeta?.imageUrl}
                                size={32}
                              />
                              <div className='min-w-0'>
                                <div className='truncate font-semibold'>
                                  {frameMeta?.name || item.frameCode}
                                </div>
                                <div className='text-muted-foreground truncate'>
                                  {item.source}
                                  {item.note ? ` • ${item.note}` : ''}
                                </div>
                              </div>
                            </div>
                            <Button
                              type='button'
                              size='icon'
                              variant='ghost'
                              className='text-destructive h-7 w-7 shrink-0'
                              disabled={revokeFrameMutation.isPending}
                              onClick={() =>
                                revokeFrameMutation.mutate(item.frameCode)
                              }
                              aria-label={t('users.grantFrameDialog.revoke')}
                            >
                              <Trash2 className='h-3.5 w-3.5' />
                            </Button>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              </form>
            </Form>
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
              adjustLevelForm.setValue(
                'setLevel',
                row.original.cosplayerProfile?.level ?? 1
              )
              setIsShowLevelDialog(true)
            }}
          />
          <TableRowAction
            label={<>{t('users.actions.grantFrames')}</>}
            icon={<Award className='size-4 text-pink-500' aria-hidden='true' />}
            onSelect={() => setIsShowGrantFrameDialog(true)}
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
