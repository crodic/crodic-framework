import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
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
import { AdminFramePreview } from '@/pages/cosplayer-levels/frame-preview'
import {
  apiGetCosplayerLevelConfig,
  apiGetUserGrantedFrames,
  apiGrantFrameToUser,
  apiRevokeFrameFromUser,
} from '@/pages/cosplayer-levels/queries'
import {
  adjustLevelFormSchema,
  grantUserFrameFormSchema,
  type AdjustLevelFormValues,
  type GrantUserFrameFormValues,
} from '@/pages/cosplayer-levels/schema'
import { apiAdjustCosplayerLevel } from './queries'

interface AdjustCosplayerLevelDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  userId: string
  displayName: string
  currentLevel: number
  currentExp: number
}

export function AdjustCosplayerLevelDialog({
  open,
  onOpenChange,
  userId,
  displayName,
  currentLevel,
  currentExp,
}: AdjustCosplayerLevelDialogProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()

  const adjustLevelForm = useForm<AdjustLevelFormValues>({
    resolver: zodResolver(adjustLevelFormSchema),
    defaultValues: {
      mode: 'addExp',
      addExp: 100,
      setLevel: currentLevel,
      reason: '',
    },
  })

  useEffect(() => {
    if (open) {
      adjustLevelForm.reset({
        mode: 'addExp',
        addExp: 100,
        setLevel: currentLevel,
        reason: '',
      })
    }
  }, [open, currentLevel, adjustLevelForm])

  const levelMode = adjustLevelForm.watch('mode')
  const watchedSetLevel = adjustLevelForm.watch('setLevel')

  const { data: levelConfigData, isLoading: isLoadingLevelConfig } = useQuery({
    queryKey: ['admin-cosplayer-level-config'],
    queryFn: apiGetCosplayerLevelConfig,
    enabled: open,
  })

  const adjustLevelMutation = useMutation({
    mutationFn: apiAdjustCosplayerLevel,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
      queryClient.invalidateQueries({ queryKey: ['user', userId] })
      queryClient.invalidateQueries({
        queryKey: ['admin-user-level-summary', userId],
      })
      onOpenChange(false)
      toast.success(t('users.messages.cosplayerLevelAdjusted'))
    },
    onError: restApiErrorHandler,
  })

  const maxLvl = levelConfigData?.maxLevel ?? 50

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-[440px]'>
        <DialogHeader>
          <DialogTitle>{t('users.levelDialog.title')}</DialogTitle>
          <DialogDescription className='tabular-nums'>
            {displayName} — Lv.{currentLevel} ({currentExp.toLocaleString()}{' '}
            EXP)
          </DialogDescription>
        </DialogHeader>
        <Form {...adjustLevelForm}>
          <form
            onSubmit={adjustLevelForm.handleSubmit((values) => {
              if (values.mode === 'addExp') {
                adjustLevelMutation.mutate({
                  id: userId,
                  addExp: values.addExp,
                  reason: values.reason?.trim() || undefined,
                })
              } else {
                adjustLevelMutation.mutate({
                  id: userId,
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
                    <FormLabel>{t('users.levelDialog.expAmount')}</FormLabel>
                    <FormControl>
                      <Input
                        type='number'
                        className='tabular-nums'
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
                          className='tabular-nums'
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
                    <FormLabel>{t('users.levelDialog.targetLevel')}</FormLabel>
                    <FormControl>
                      <Input
                        type='number'
                        min={1}
                        max={maxLvl}
                        className='tabular-nums'
                        value={field.value}
                        onChange={(e) =>
                          field.onChange(
                            Math.min(
                              maxLvl,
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
              {isLoadingLevelConfig ? (
                <div className='text-muted-foreground flex items-center gap-2 py-3 text-xs'>
                  <Loader2
                    className='size-3.5 animate-spin'
                    aria-hidden='true'
                  />
                  <span>{t('common.loading', 'Loading...')}</span>
                </div>
              ) : (
                <div className='max-h-44 overflow-y-auto pr-0.5'>
                  <div className='grid grid-cols-5 gap-1.5 text-center text-[11px] tabular-nums'>
                    {(levelConfigData?.levels ?? []).map((tier) => {
                      const isCurrent = currentLevel === tier.level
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
                              ? 'border-primary bg-primary/15 text-primary font-bold'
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
              )}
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
                onClick={() => onOpenChange(false)}
              >
                {t('common.cancel', 'Cancel')}
              </Button>
              <Button type='submit' disabled={adjustLevelMutation.isPending}>
                {adjustLevelMutation.isPending && (
                  <Loader2
                    className='mr-1.5 size-4 animate-spin'
                    aria-hidden='true'
                  />
                )}
                {t('common.save', 'Save')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}

interface GrantUserFrameDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  userId: string
  displayName: string
}

export function GrantUserFrameDialog({
  open,
  onOpenChange,
  userId,
  displayName,
}: GrantUserFrameDialogProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [revokingFrameId, setRevokingFrameId] = useState<string | null>(null)

  const grantFrameForm = useForm<GrantUserFrameFormValues>({
    resolver: zodResolver(grantUserFrameFormSchema),
    defaultValues: {
      frameId: '',
      source: 'event',
      note: '',
    },
  })

  const { data: levelConfigData } = useQuery({
    queryKey: ['admin-cosplayer-level-config'],
    queryFn: apiGetCosplayerLevelConfig,
    enabled: open,
  })

  const { data: grantedFrames = [], isLoading: isLoadingGrantedFrames } =
    useQuery({
      queryKey: ['admin-user-granted-frames', userId],
      queryFn: () => apiGetUserGrantedFrames(userId),
      enabled: open,
    })

  const grantFrameMutation = useMutation({
    mutationFn: (payload: Parameters<typeof apiGrantFrameToUser>[1]) =>
      apiGrantFrameToUser(userId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['admin-user-granted-frames', userId],
      })
      queryClient.invalidateQueries({
        queryKey: ['admin-user-level-summary', userId],
      })
      grantFrameForm.reset({ frameId: '', source: 'event', note: '' })
      toast.success(t('users.messages.frameGranted'))
    },
    onError: restApiErrorHandler,
  })

  const revokeFrameMutation = useMutation({
    mutationFn: (frameId: string) => apiRevokeFrameFromUser(userId, frameId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['admin-user-granted-frames', userId],
      })
      queryClient.invalidateQueries({
        queryKey: ['admin-user-level-summary', userId],
      })
      queryClient.invalidateQueries({ queryKey: ['users'] })
      queryClient.invalidateQueries({ queryKey: ['user', userId] })
      setRevokingFrameId(null)
      toast.success(t('users.messages.frameRevoked'))
    },
    onError: restApiErrorHandler,
  })

  return (
    <>
      {revokingFrameId && (
        <DeleteAlertDialog
          open={Boolean(revokingFrameId)}
          onOpenChange={(isOpen) => {
            if (!isOpen) setRevokingFrameId(null)
          }}
          handleDelete={() => revokeFrameMutation.mutate(revokingFrameId)}
          isLoading={revokeFrameMutation.isPending}
          title='users.grantFrameDialog.revokeConfirmTitle'
          description='users.grantFrameDialog.revokeConfirmDesc'
          confirmText='users.grantFrameDialog.revoke'
        />
      )}
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className='sm:max-w-[480px]'>
          <DialogHeader>
            <DialogTitle>{t('users.grantFrameDialog.title')}</DialogTitle>
            <DialogDescription>
              {t('users.grantFrameDialog.description', { name: displayName })}
            </DialogDescription>
          </DialogHeader>
          <Form {...grantFrameForm}>
            <form
              onSubmit={grantFrameForm.handleSubmit((values) => {
                grantFrameMutation.mutate({
                  frameId: values.frameId,
                  source: values.source,
                  note: values.note?.trim() || null,
                })
              })}
              className='space-y-4 py-2'
            >
              <FormField
                control={grantFrameForm.control}
                name='frameId'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('users.grantFrameDialog.selectFrame')}
                    </FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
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
                        {(levelConfigData?.frames ?? [])
                          .filter((f) => f.isActive)
                          .map((f) => (
                            <SelectItem key={f.id} value={f.id}>
                              {f.name}
                              {f.minLevel !== null ? ` (Lv.${f.minLevel})` : ''}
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
                      <FormLabel>{t('users.grantFrameDialog.note')}</FormLabel>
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
                {grantFrameMutation.isPending && (
                  <Loader2
                    className='mr-1.5 size-4 animate-spin'
                    aria-hidden='true'
                  />
                )}
                {t('users.grantFrameDialog.grantBtn')}
              </Button>

              <div className='space-y-2 border-t pt-3'>
                <Label>{t('users.grantFrameDialog.grantedList')}</Label>
                {isLoadingGrantedFrames ? (
                  <div className='text-muted-foreground flex items-center gap-2 py-2 text-xs'>
                    <Loader2
                      className='size-3.5 animate-spin'
                      aria-hidden='true'
                    />
                    <span>{t('common.loading', 'Loading...')}</span>
                  </div>
                ) : grantedFrames.length === 0 ? (
                  <p className='text-muted-foreground text-xs'>
                    {t('users.grantFrameDialog.noGranted')}
                  </p>
                ) : (
                  <div className='max-h-48 space-y-2 overflow-y-auto'>
                    {grantedFrames.map((item) => {
                      const frameMeta = (levelConfigData?.frames ?? []).find(
                        (f) => f.id === String(item.frameId)
                      )
                      return (
                        <div
                          key={item.id}
                          className='flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs'
                        >
                          <div className='flex min-w-0 items-center gap-2.5'>
                            <AdminFramePreview
                              imageUrl={frameMeta?.imageUrl}
                              scaleRatio={frameMeta?.scaleRatio}
                              size={36}
                            />
                            <div className='min-w-0'>
                              <div className='truncate font-semibold'>
                                {frameMeta?.name || `#${item.frameId}`}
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
                            className='text-destructive hover:text-destructive size-7 shrink-0'
                            disabled={revokeFrameMutation.isPending}
                            onClick={() =>
                              setRevokingFrameId(String(item.frameId))
                            }
                            aria-label={t('users.grantFrameDialog.revoke')}
                          >
                            <Trash2 className='size-3.5' aria-hidden='true' />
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
    </>
  )
}
