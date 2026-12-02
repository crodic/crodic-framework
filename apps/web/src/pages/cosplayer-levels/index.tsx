import { useEffect, useState } from 'react'
import { useFieldArray, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Award,
  Crown,
  Edit2,
  FolderOpen,
  Loader2,
  Plus,
  Save,
  Trash2,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { restApiErrorHandler } from '@/lib/rest-api-handler'
import { useBreadcrumb } from '@/hooks/use-breadcrumb'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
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
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { DeleteAlertDialog } from '@/components/common/delete-alert-dialog'
import { Main } from '@/components/layout/main'
import { PageHeader } from '@/components/layout/page-shell'
import { FilePickerDialog } from '@/pages/files/file-picker-dialog'
import { AdminFramePreview } from './frame-preview'
import {
  apiCreateAvatarFrame,
  apiDeleteAvatarFrame,
  apiGetCosplayerLevelConfig,
  apiUpdateAvatarFrame,
  apiUpdateCosplayerLevelConfig,
  type AdminAvatarFrameItem,
} from './queries'
import {
  avatarFrameFormSchema,
  levelConfigFormSchema,
  type AvatarFrameFormValues,
  type LevelConfigFormValues,
} from './schema'

export function PageCosplayerLevels() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()

  useBreadcrumb([
    { title: t('navigation.kosume.title', 'Quản trị Kosume') },
    { title: t('cosplayerLevels.headerTitle') },
  ])

  const { data, isLoading } = useQuery({
    queryKey: ['admin-cosplayer-level-config'],
    queryFn: apiGetCosplayerLevelConfig,
  })

  const levelForm = useForm<LevelConfigFormValues>({
    resolver: zodResolver(levelConfigFormSchema),
    defaultValues: {
      maxLevel: 10,
      levels: [],
    },
  })

  const { fields: levelFields } = useFieldArray({
    control: levelForm.control,
    name: 'levels',
  })

  const [frameDialogOpen, setFrameDialogOpen] = useState(false)
  const [filePickerOpen, setFilePickerOpen] = useState(false)
  const [editingFrame, setEditingFrame] = useState<AdminAvatarFrameItem | null>(
    null
  )
  const [deletingFrame, setDeletingFrame] =
    useState<AdminAvatarFrameItem | null>(null)

  const frameForm = useForm<AvatarFrameFormValues>({
    resolver: zodResolver(avatarFrameFormSchema),
    defaultValues: {
      name: '',
      imageUrl: '',
      scaleRatio: 1.45,
      isActive: true,
      sortOrder: 100,
    },
  })

  const watchedImageUrl = frameForm.watch('imageUrl')
  const watchedScaleRatio = frameForm.watch('scaleRatio')

  useEffect(() => {
    if (data) {
      levelForm.reset({
        maxLevel: data.maxLevel,
        levels: data.levels.map((l) => ({
          level: l.level,
          minExp: l.minExp,
          title: l.title,
          titleKey: l.titleKey ?? null,
          frameId: l.frameId ?? null,
        })),
      })
    }
  }, [data, levelForm])

  const handleMaxLevelChange = (nextMax: number) => {
    const clamped = Math.min(50, Math.max(1, Math.floor(nextMax || 1)))
    const currentLevels = levelForm.getValues('levels')
    const map = new Map(currentLevels.map((l) => [l.level, l]))
    const next: LevelConfigFormValues['levels'] = []
    let prevExp = -1
    for (let lvl = 1; lvl <= clamped; lvl++) {
      const existing = map.get(lvl)
      if (existing) {
        next.push(existing)
        prevExp = existing.minExp
      } else {
        const suggestedExp = prevExp < 0 ? 0 : Math.round(prevExp * 1.45 + 500)
        next.push({
          level: lvl,
          minExp: suggestedExp,
          title: `Level ${lvl}`,
          titleKey: null,
          frameId: null,
        })
        prevExp = suggestedExp
      }
    }
    levelForm.setValue('maxLevel', clamped, { shouldDirty: true })
    levelForm.setValue('levels', next, { shouldDirty: true })
  }

  const saveConfigMutation = useMutation({
    mutationFn: apiUpdateCosplayerLevelConfig,
    onSuccess: (updated) => {
      queryClient.setQueryData(['admin-cosplayer-level-config'], updated)
      toast.success(t('cosplayerLevels.saveConfigSuccess'))
    },
    onError: restApiErrorHandler,
  })

  const createFrameMutation = useMutation({
    mutationFn: apiCreateAvatarFrame,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['admin-cosplayer-level-config'],
      })
      setFrameDialogOpen(false)
      toast.success(t('cosplayerLevels.frameCreated'))
    },
    onError: restApiErrorHandler,
  })

  const updateFrameMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string
      payload: Parameters<typeof apiUpdateAvatarFrame>[1]
    }) => apiUpdateAvatarFrame(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['admin-cosplayer-level-config'],
      })
      setFrameDialogOpen(false)
      toast.success(t('cosplayerLevels.frameUpdated'))
    },
    onError: restApiErrorHandler,
  })

  const deleteFrameMutation = useMutation({
    mutationFn: apiDeleteAvatarFrame,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['admin-cosplayer-level-config'],
      })
      setDeletingFrame(null)
      toast.success(t('cosplayerLevels.frameDeleted'))
    },
    onError: restApiErrorHandler,
  })

  const openCreateFrame = () => {
    setEditingFrame(null)
    frameForm.reset({
      name: '',
      imageUrl: '',
      scaleRatio: 1.45,
      isActive: true,
      sortOrder: (data?.frames.length ?? 0) + 1,
    })
    setFrameDialogOpen(true)
  }

  const openEditFrame = (frame: AdminAvatarFrameItem) => {
    setEditingFrame(frame)
    frameForm.reset({
      name: frame.name,
      imageUrl: frame.imageUrl || '',
      scaleRatio: Number(frame.scaleRatio ?? 1.45),
      isActive: frame.isActive,
      sortOrder: Number(frame.sortOrder ?? 0),
    })
    setFrameDialogOpen(true)
  }

  const onSubmitFrame = (values: AvatarFrameFormValues) => {
    const payload = {
      name: values.name.trim(),
      imageUrl: values.imageUrl.trim(),
      scaleRatio: values.scaleRatio,
      isActive: values.isActive,
      sortOrder: values.sortOrder,
    }

    if (editingFrame) {
      updateFrameMutation.mutate({
        id: editingFrame.id,
        payload,
      })
    } else {
      createFrameMutation.mutate(payload)
    }
  }

  const frames = data?.frames ?? []

  return (
    <>
      <Main className='flex-1'>
        <PageHeader
          title={
            <div className='flex items-center gap-2'>
              <Crown className='text-primary size-6' aria-hidden='true' />
              <span>{t('cosplayerLevels.headerTitle')}</span>
            </div>
          }
          description={t('cosplayerLevels.configCardDesc')}
        />

        <div className='space-y-6'>
          {/* 1. Max Level & Level Milestones Table */}
          <Form {...levelForm}>
            <form
              onSubmit={levelForm.handleSubmit((values) =>
                saveConfigMutation.mutate(values)
              )}
            >
              <Card className='border-border/80 shadow-xs'>
                <CardHeader className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
                  <div className='flex items-center gap-2.5'>
                    <div className='bg-primary/10 text-primary flex size-8 shrink-0 items-center justify-center rounded-lg'>
                      <Crown className='size-4' aria-hidden='true' />
                    </div>
                    <div>
                      <CardTitle>
                        {t('cosplayerLevels.configCardTitle')}
                      </CardTitle>
                      <CardDescription>
                        {t('cosplayerLevels.configCardDesc')}
                      </CardDescription>
                    </div>
                  </div>

                  <div className='flex flex-wrap items-center gap-3'>
                    <FormField
                      control={levelForm.control}
                      name='maxLevel'
                      render={({ field }) => (
                        <FormItem className='flex items-center gap-2 space-y-0'>
                          <FormLabel className='whitespace-nowrap'>
                            {t('cosplayerLevels.maxLevelLabel')}
                          </FormLabel>
                          <FormControl>
                            <Input
                              type='number'
                              min={1}
                              max={50}
                              value={field.value}
                              onChange={(e) =>
                                handleMaxLevelChange(Number(e.target.value))
                              }
                              className='w-20 tabular-nums'
                            />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                    <Button
                      type='submit'
                      disabled={isLoading || saveConfigMutation.isPending}
                    >
                      {saveConfigMutation.isPending ? (
                        <Loader2
                          className='mr-1.5 size-4 animate-spin'
                          aria-hidden='true'
                        />
                      ) : (
                        <Save className='mr-1.5 size-4' aria-hidden='true' />
                      )}
                      {t('cosplayerLevels.saveConfigBtn')}
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  {isLoading ? (
                    <div className='text-muted-foreground flex items-center justify-center gap-2 py-12 text-sm'>
                      <Loader2
                        className='size-4 animate-spin'
                        aria-hidden='true'
                      />
                      <span>{t('common.loading', 'Loading...')}</span>
                    </div>
                  ) : (
                    <div className='rounded-md border'>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className='w-24'>
                              {t('cosplayerLevels.colLevel')}
                            </TableHead>
                            <TableHead className='w-44'>
                              {t('cosplayerLevels.colMinExp')}
                            </TableHead>
                            <TableHead className='min-w-[200px]'>
                              {t('cosplayerLevels.colTitle')}
                            </TableHead>
                            <TableHead className='min-w-[280px]'>
                              {t('cosplayerLevels.colFrame')}
                            </TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {levelFields.map((lvlField, idx) => (
                            <TableRow key={lvlField.id}>
                              <TableCell className='font-semibold tabular-nums'>
                                Lv.{lvlField.level}
                              </TableCell>
                              <TableCell>
                                <FormField
                                  control={levelForm.control}
                                  name={`levels.${idx}.minExp`}
                                  render={({ field }) => (
                                    <FormItem className='space-y-0'>
                                      <FormControl>
                                        <Input
                                          type='number'
                                          min={0}
                                          disabled={lvlField.level === 1}
                                          value={field.value}
                                          onChange={(e) =>
                                            field.onChange(
                                              Math.max(
                                                0,
                                                Math.floor(
                                                  Number(e.target.value) || 0
                                                )
                                              )
                                            )
                                          }
                                          className='w-36 tabular-nums'
                                        />
                                      </FormControl>
                                      <FormMessage />
                                    </FormItem>
                                  )}
                                />
                              </TableCell>
                              <TableCell>
                                <FormField
                                  control={levelForm.control}
                                  name={`levels.${idx}.title`}
                                  render={({ field }) => (
                                    <FormItem className='space-y-0'>
                                      <FormControl>
                                        <Input
                                          {...field}
                                          className='min-w-[180px]'
                                        />
                                      </FormControl>
                                      <FormMessage />
                                    </FormItem>
                                  )}
                                />
                              </TableCell>
                              <TableCell>
                                <FormField
                                  control={levelForm.control}
                                  name={`levels.${idx}.frameId`}
                                  render={({ field }) => {
                                    const selectedFrame = frames.find(
                                      (f) => field.value && f.id === field.value
                                    )
                                    return (
                                      <FormItem className='space-y-0'>
                                        <div className='flex items-center gap-2.5'>
                                          <AdminFramePreview
                                            imageUrl={selectedFrame?.imageUrl}
                                            scaleRatio={
                                              selectedFrame?.scaleRatio
                                            }
                                            size={40}
                                          />
                                          <Select
                                            value={field.value || 'none'}
                                            onValueChange={(val) =>
                                              field.onChange(
                                                val === 'none' ? null : val
                                              )
                                            }
                                          >
                                            <FormControl>
                                              <SelectTrigger className='min-w-[220px]'>
                                                <SelectValue
                                                  placeholder={t(
                                                    'cosplayerLevels.unassignedPlaceholder'
                                                  )}
                                                />
                                              </SelectTrigger>
                                            </FormControl>
                                            <SelectContent>
                                              <SelectItem value='none'>
                                                {t(
                                                  'cosplayerLevels.unassignedOption'
                                                )}
                                              </SelectItem>
                                              {frames.map((f) => (
                                                <SelectItem
                                                  key={f.id}
                                                  value={f.id}
                                                >
                                                  {f.name}
                                                </SelectItem>
                                              ))}
                                            </SelectContent>
                                          </Select>
                                        </div>
                                      </FormItem>
                                    )
                                  }}
                                />
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </form>
          </Form>

          {/* 2. Avatar Frames Library */}
          <Card className='border-border/80 shadow-xs'>
            <CardHeader className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
              <div className='flex items-center gap-2.5'>
                <div className='bg-primary/10 text-primary flex size-8 shrink-0 items-center justify-center rounded-lg'>
                  <Award className='size-4' aria-hidden='true' />
                </div>
                <div>
                  <CardTitle>{t('cosplayerLevels.framesCardTitle')}</CardTitle>
                  <CardDescription>
                    {t('cosplayerLevels.framesCardDesc')}
                  </CardDescription>
                </div>
              </div>
              <Button onClick={openCreateFrame}>
                <Plus className='mr-1.5 size-4' aria-hidden='true' />
                {t('cosplayerLevels.addFrameBtn')}
              </Button>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className='text-muted-foreground flex items-center justify-center gap-2 py-12 text-sm'>
                  <Loader2 className='size-4 animate-spin' aria-hidden='true' />
                  <span>{t('common.loading', 'Loading...')}</span>
                </div>
              ) : frames.length === 0 ? (
                <div className='flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed py-12 text-center'>
                  <Award
                    className='text-muted-foreground size-8'
                    aria-hidden='true'
                  />
                  <p className='text-muted-foreground text-sm'>
                    {t('cosplayerLevels.emptyFrames')}
                  </p>
                  <Button variant='outline' onClick={openCreateFrame}>
                    <Plus className='mr-1.5 size-4' aria-hidden='true' />
                    {t('cosplayerLevels.addFrameBtn')}
                  </Button>
                </div>
              ) : (
                <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3'>
                  {frames.map((frame) => (
                    <div
                      key={frame.id}
                      className='border-border/80 bg-card flex items-center justify-between gap-3 rounded-xl border p-3.5'
                    >
                      <div className='flex min-w-0 items-center gap-3'>
                        <AdminFramePreview
                          imageUrl={frame.imageUrl}
                          scaleRatio={frame.scaleRatio}
                          size={52}
                        />
                        <div className='min-w-0 space-y-1'>
                          <div className='flex flex-wrap items-center gap-1.5'>
                            <span className='truncate font-semibold'>
                              {frame.name}
                            </span>
                            {!frame.isActive && (
                              <Badge variant='secondary'>
                                {t('cosplayerLevels.hiddenBadge')}
                              </Badge>
                            )}
                            {frame.minLevel !== null && (
                              <Badge variant='outline' className='tabular-nums'>
                                Lv.{frame.minLevel}
                              </Badge>
                            )}
                          </div>
                          <div className='text-muted-foreground truncate text-xs tabular-nums'>
                            ×{Number(frame.scaleRatio).toFixed(2)} • #
                            {frame.sortOrder}
                          </div>
                        </div>
                      </div>
                      <div className='flex shrink-0 items-center gap-1'>
                        <Button
                          size='icon'
                          variant='ghost'
                          onClick={() => openEditFrame(frame)}
                          aria-label={t('cosplayerLevels.editFrameAria')}
                        >
                          <Edit2 className='size-4' aria-hidden='true' />
                        </Button>
                        <Button
                          size='icon'
                          variant='ghost'
                          className='text-destructive hover:text-destructive'
                          disabled={deleteFrameMutation.isPending}
                          onClick={() => setDeletingFrame(frame)}
                          aria-label={t('cosplayerLevels.deleteFrameAria')}
                        >
                          <Trash2 className='size-4' aria-hidden='true' />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </Main>

      {/* Delete Frame Confirmation Dialog */}
      {deletingFrame && (
        <DeleteAlertDialog
          open={Boolean(deletingFrame)}
          onOpenChange={(open) => {
            if (!open) setDeletingFrame(null)
          }}
          handleDelete={() => deleteFrameMutation.mutate(deletingFrame.id)}
          isLoading={deleteFrameMutation.isPending}
          title='cosplayerLevels.deleteDialogTitle'
          description='cosplayerLevels.deleteDialogDesc'
          translationValues={{ name: deletingFrame.name }}
        />
      )}

      {/* Create / Edit Frame Dialog */}
      <Dialog open={frameDialogOpen} onOpenChange={setFrameDialogOpen}>
        <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-[520px]'>
          <DialogHeader>
            <DialogTitle>
              {editingFrame
                ? t('cosplayerLevels.dialogEditTitle')
                : t('cosplayerLevels.dialogCreateTitle')}
            </DialogTitle>
            <DialogDescription>
              {t('cosplayerLevels.dialogDesc')}
            </DialogDescription>
          </DialogHeader>
          <Form {...frameForm}>
            <form
              onSubmit={frameForm.handleSubmit(onSubmitFrame)}
              className='space-y-4 py-2'
            >
              <div className='bg-muted/40 flex flex-col items-center justify-center gap-1.5 rounded-xl border p-4'>
                <AdminFramePreview
                  imageUrl={watchedImageUrl.trim() || null}
                  scaleRatio={watchedScaleRatio}
                  size={96}
                />
                <span className='text-muted-foreground text-xs tabular-nums'>
                  {t('cosplayerLevels.fieldScaleRatio')}: ×
                  {Number(watchedScaleRatio || 1.45).toFixed(2)}
                </span>
              </div>

              <FormField
                control={frameForm.control}
                name='name'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('cosplayerLevels.fieldName')}</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        placeholder={t('cosplayerLevels.fieldNamePlaceholder')}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={frameForm.control}
                name='imageUrl'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('cosplayerLevels.fieldImageUrl')}</FormLabel>
                    <div className='flex items-center gap-2'>
                      <FormControl>
                        <Input
                          {...field}
                          placeholder={t(
                            'cosplayerLevels.fieldImageUrlPlaceholder'
                          )}
                        />
                      </FormControl>
                      <Button
                        type='button'
                        variant='outline'
                        className='shrink-0'
                        onClick={() => setFilePickerOpen(true)}
                      >
                        <FolderOpen
                          className='mr-1.5 size-4'
                          aria-hidden='true'
                        />
                        {t('cosplayerLevels.pickFileBtn')}
                      </Button>
                    </div>
                    <FormDescription>
                      {t('cosplayerLevels.fieldImageUrlHint')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className='grid grid-cols-2 gap-3'>
                <FormField
                  control={frameForm.control}
                  name='scaleRatio'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t('cosplayerLevels.fieldScaleRatio')}
                      </FormLabel>
                      <FormControl>
                        <Input
                          type='number'
                          step='0.05'
                          min='1'
                          max='2.5'
                          className='tabular-nums'
                          value={field.value}
                          onChange={(e) =>
                            field.onChange(Number(e.target.value) || 1.45)
                          }
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={frameForm.control}
                  name='sortOrder'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t('cosplayerLevels.fieldSortOrder')}
                      </FormLabel>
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
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={frameForm.control}
                name='isActive'
                render={({ field }) => (
                  <FormItem className='flex items-center justify-between rounded-xl border p-3'>
                    <div className='space-y-0.5'>
                      <FormLabel>
                        {t('cosplayerLevels.fieldIsActive')}
                      </FormLabel>
                      <FormDescription>
                        {t('cosplayerLevels.fieldIsActiveDesc')}
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              <DialogFooter>
                <Button
                  type='button'
                  variant='outline'
                  onClick={() => setFrameDialogOpen(false)}
                >
                  {t('common.cancel', 'Cancel')}
                </Button>
                <Button
                  type='submit'
                  disabled={
                    createFrameMutation.isPending ||
                    updateFrameMutation.isPending
                  }
                >
                  {(createFrameMutation.isPending ||
                    updateFrameMutation.isPending) && (
                    <Loader2
                      className='mr-1.5 size-4 animate-spin'
                      aria-hidden='true'
                    />
                  )}
                  {t('cosplayerLevels.saveFrameBtn')}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <FilePickerDialog
        open={filePickerOpen}
        onOpenChange={setFilePickerOpen}
        mode='url'
        accept='.svg,image/svg+xml'
        title={t('cosplayerLevels.pickFileTitle')}
        value={watchedImageUrl}
        onValueChange={(url) => {
          frameForm.setValue('imageUrl', url || '', {
            shouldDirty: true,
            shouldValidate: true,
          })
        }}
      />
    </>
  )
}
