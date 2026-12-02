import { useEffect, useState } from 'react'
import { useFieldArray, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Crown,
  Download,
  Edit2,
  FolderOpen,
  Plus,
  Save,
  Trash2,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { restApiErrorHandler } from '@/lib/rest-api-handler'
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
import { Textarea } from '@/components/ui/textarea'
import { Main } from '@/components/layout/main'
import { FilePickerDialog } from '@/pages/files/file-picker-dialog'
import {
  AdminFramePreview,
  FRAME_SVG_PRESETS,
  downloadFrameSvg,
} from './frame-preview'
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

const SVG_PRESETS = [
  'lv1_spark',
  'lv2_rose',
  'lv3_violet',
  'lv4_crystal',
  'lv5_prism',
  'lv6_chrysalis',
  'lv7_papillon',
  'lv8_celestial',
  'lv9_seraph',
  'lv10_sovereign',
]

export function PageCosplayerLevels() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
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

  const frameForm = useForm<AvatarFrameFormValues>({
    resolver: zodResolver(avatarFrameFormSchema),
    defaultValues: {
      code: '',
      name: '',
      svgPreset: 'lv10_sovereign',
      svgCode: '',
      imageUrl: '',
      isAnimated: false,
      scaleRatio: 1.3,
      isActive: true,
      sortOrder: 100,
    },
  })

  const watchedSvgPreset = frameForm.watch('svgPreset')
  const watchedSvgCode = frameForm.watch('svgCode')
  const watchedImageUrl = frameForm.watch('imageUrl')

  useEffect(() => {
    if (data) {
      levelForm.reset({
        maxLevel: data.maxLevel,
        levels: data.levels.map((l) => ({
          level: l.level,
          minExp: l.minExp,
          title: l.title,
          titleKey: l.titleKey ?? null,
          frameId:
            l.frameId ??
            data.frames.find((f) => f.code === l.frameCode)?.id ??
            null,
          frameCode: l.frameCode ?? null,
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
          frameCode: null,
        })
        prevExp = suggestedExp
      }
    }
    levelForm.setValue('maxLevel', clamped)
    levelForm.setValue('levels', next)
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
      toast.success(t('cosplayerLevels.frameDeleted'))
    },
    onError: restApiErrorHandler,
  })

  const openCreateFrame = () => {
    setEditingFrame(null)
    frameForm.reset({
      code: '',
      name: '',
      svgPreset: 'lv10_sovereign',
      svgCode: '',
      imageUrl: '',
      isAnimated: false,
      scaleRatio: 1.3,
      isActive: true,
      sortOrder: (data?.frames.length ?? 0) + 1,
    })
    setFrameDialogOpen(true)
  }

  const openEditFrame = (frame: AdminAvatarFrameItem) => {
    setEditingFrame(frame)
    frameForm.reset({
      code: frame.code,
      name: frame.name,
      svgPreset: frame.svgPreset || 'none',
      svgCode: frame.svgCode || '',
      imageUrl: frame.imageUrl || '',
      isAnimated: frame.isAnimated,
      scaleRatio: Number(frame.scaleRatio ?? 1.3),
      isActive: frame.isActive,
      sortOrder: Number(frame.sortOrder ?? 0),
    })
    setFrameDialogOpen(true)
  }

  const onSubmitFrame = (values: AvatarFrameFormValues) => {
    const svgPreset =
      values.svgPreset && values.svgPreset !== 'none' ? values.svgPreset : null
    const svgCode = values.svgCode.trim() || null
    const imageUrl = values.imageUrl.trim() || null

    if (editingFrame) {
      updateFrameMutation.mutate({
        id: editingFrame.id,
        payload: {
          name: values.name.trim(),
          svgPreset,
          svgCode,
          imageUrl,
          isAnimated: values.isAnimated,
          scaleRatio: values.scaleRatio,
          isActive: values.isActive,
          sortOrder: values.sortOrder,
        },
      })
    } else {
      createFrameMutation.mutate({
        code: values.code.trim().toLowerCase(),
        name: values.name.trim(),
        svgPreset,
        svgCode,
        imageUrl,
        isAnimated: values.isAnimated,
        scaleRatio: values.scaleRatio,
        isActive: values.isActive,
        sortOrder: values.sortOrder,
      })
    }
  }

  return (
    <>
      <Main className='space-y-6'>
        <div className='flex items-center gap-2'>
          <Crown className='h-5 w-5 text-violet-500' />
          <h1 className='text-2xl font-bold tracking-tight'>
            {t('cosplayerLevels.headerTitle')}
          </h1>
        </div>

        {/* 1. Max Level & Level Table Form */}
        <Form {...levelForm}>
          <form
            onSubmit={levelForm.handleSubmit((values) =>
              saveConfigMutation.mutate(values)
            )}
          >
            <Card>
              <CardHeader className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
                <div>
                  <CardTitle>{t('cosplayerLevels.configCardTitle')}</CardTitle>
                  <CardDescription>
                    {t('cosplayerLevels.configCardDesc')}
                  </CardDescription>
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
                            className='w-20'
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                  <Button
                    type='submit'
                    disabled={isLoading || saveConfigMutation.isPending}
                  >
                    <Save className='mr-1.5 h-4 w-4' />
                    {t('cosplayerLevels.saveConfigBtn')}
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className='overflow-x-auto'>
                  <table className='w-full text-sm'>
                    <thead>
                      <tr className='text-muted-foreground border-b text-left'>
                        <th className='py-2 pr-3 font-medium'>
                          {t('cosplayerLevels.colLevel')}
                        </th>
                        <th className='py-2 pr-3 font-medium'>
                          {t('cosplayerLevels.colMinExp')}
                        </th>
                        <th className='py-2 pr-3 font-medium'>
                          {t('cosplayerLevels.colTitle')}
                        </th>
                        <th className='py-2 font-medium'>
                          {t('cosplayerLevels.colFrame')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className='divide-y'>
                      {levelFields.map((lvlField, idx) => (
                        <tr key={lvlField.id}>
                          <td className='py-2.5 pr-3 font-bold'>
                            Lv.{lvlField.level}
                          </td>
                          <td className='py-2.5 pr-3'>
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
                                      className='w-32'
                                    />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                          </td>
                          <td className='py-2.5 pr-3'>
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
                          </td>
                          <td className='py-2.5'>
                            <FormField
                              control={levelForm.control}
                              name={`levels.${idx}.frameId`}
                              render={({ field }) => {
                                const fallbackCode = levelForm.getValues(
                                  `levels.${idx}.frameCode`
                                )
                                const selectedFrame = (data?.frames ?? []).find(
                                  (f) =>
                                    (field.value && f.id === field.value) ||
                                    (!field.value &&
                                      fallbackCode &&
                                      f.code === fallbackCode)
                                )
                                return (
                                  <FormItem className='space-y-0'>
                                    <div className='flex items-center gap-2.5'>
                                      <AdminFramePreview
                                        svgPreset={selectedFrame?.svgPreset}
                                        svgCode={selectedFrame?.svgCode}
                                        imageUrl={selectedFrame?.imageUrl}
                                        size={36}
                                      />
                                      <Select
                                        value={
                                          field.value ||
                                          selectedFrame?.id ||
                                          'none'
                                        }
                                        onValueChange={(val) => {
                                          const nextId =
                                            val === 'none' ? null : val
                                          field.onChange(nextId)
                                          const found = (
                                            data?.frames ?? []
                                          ).find((x) => x.id === nextId)
                                          levelForm.setValue(
                                            `levels.${idx}.frameCode`,
                                            found?.code ?? null
                                          )
                                        }}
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
                                          {(data?.frames ?? []).map((f) => (
                                            <SelectItem key={f.id} value={f.id}>
                                              {f.name} ({f.code})
                                            </SelectItem>
                                          ))}
                                        </SelectContent>
                                      </Select>
                                    </div>
                                  </FormItem>
                                )
                              }}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </form>
        </Form>

        {/* 2. Avatar Frames Repository */}
        <Card>
          <CardHeader className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
            <div>
              <CardTitle>{t('cosplayerLevels.framesCardTitle')}</CardTitle>
              <CardDescription>
                {t('cosplayerLevels.framesCardDesc')}
              </CardDescription>
            </div>
            <Button onClick={openCreateFrame}>
              <Plus className='mr-1.5 h-4 w-4' />
              {t('cosplayerLevels.addFrameBtn')}
            </Button>
          </CardHeader>
          <CardContent>
            <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3'>
              {(data?.frames ?? []).map((frame) => (
                <div
                  key={frame.id}
                  className='flex items-center justify-between gap-3 rounded-xl border p-3.5'
                >
                  <div className='flex min-w-0 items-center gap-3'>
                    <AdminFramePreview
                      svgPreset={frame.svgPreset}
                      svgCode={frame.svgCode}
                      imageUrl={frame.imageUrl}
                      size={48}
                    />
                    <div className='min-w-0 space-y-1'>
                      <div className='flex items-center gap-2'>
                        <span className='truncate font-semibold'>
                          {frame.name}
                        </span>
                        {!frame.isActive && (
                          <Badge variant='secondary'>
                            {t('cosplayerLevels.hiddenBadge')}
                          </Badge>
                        )}
                        {frame.minLevel !== null && (
                          <Badge variant='outline'>Lv.{frame.minLevel}</Badge>
                        )}
                      </div>
                      <div className='text-muted-foreground truncate font-mono text-xs'>
                        {frame.code}
                        {frame.imageUrl
                          ? ` • ${t('cosplayerLevels.customUrlLabel')}`
                          : frame.svgCode
                            ? ` • ${t('cosplayerLevels.customSvgLabel', 'Custom SVG')}`
                            : ` • ${frame.svgPreset || 'none'}`}
                      </div>
                    </div>
                  </div>
                  <div className='flex shrink-0 items-center gap-1'>
                    {(frame.svgCode ||
                      (frame.svgPreset &&
                        FRAME_SVG_PRESETS[frame.svgPreset])) && (
                      <Button
                        size='icon'
                        variant='ghost'
                        onClick={() =>
                          downloadFrameSvg(
                            frame.code || frame.svgPreset || 'frame',
                            frame.svgCode
                          )
                        }
                        title={t('cosplayerLevels.downloadSvgTitle')}
                        aria-label={t('cosplayerLevels.downloadSvgTitle')}
                      >
                        <Download className='h-4 w-4' />
                      </Button>
                    )}
                    <Button
                      size='icon'
                      variant='ghost'
                      onClick={() => openEditFrame(frame)}
                      aria-label={t('cosplayerLevels.editFrameAria')}
                    >
                      <Edit2 className='h-4 w-4' />
                    </Button>
                    <Button
                      size='icon'
                      variant='ghost'
                      className='text-destructive'
                      disabled={deleteFrameMutation.isPending}
                      onClick={() => deleteFrameMutation.mutate(frame.id)}
                      aria-label={t('cosplayerLevels.deleteFrameAria')}
                    >
                      <Trash2 className='h-4 w-4' />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </Main>

      {/* Create / Edit Frame Dialog with React Hook Form + Zod */}
      <Dialog open={frameDialogOpen} onOpenChange={setFrameDialogOpen}>
        <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-[540px]'>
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
              <div className='flex justify-center py-1'>
                <AdminFramePreview
                  svgPreset={
                    watchedSvgPreset !== 'none' ? watchedSvgPreset : null
                  }
                  svgCode={watchedSvgCode.trim() || null}
                  imageUrl={watchedImageUrl.trim() || null}
                  size={84}
                />
              </div>

              <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
                <FormField
                  control={frameForm.control}
                  name='code'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('cosplayerLevels.fieldCode')}</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          disabled={Boolean(editingFrame)}
                          placeholder={t(
                            'cosplayerLevels.fieldCodePlaceholder'
                          )}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={frameForm.control}
                  name='name'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('cosplayerLevels.fieldName')}</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          placeholder={t(
                            'cosplayerLevels.fieldNamePlaceholder'
                          )}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={frameForm.control}
                name='svgPreset'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('cosplayerLevels.fieldSvgPreset')}</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value='none'>
                          {t('cosplayerLevels.noPresetOption')}
                        </SelectItem>
                        {SVG_PRESETS.map((preset) => (
                          <SelectItem key={preset} value={preset}>
                            {preset}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={frameForm.control}
                name='svgCode'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('cosplayerLevels.fieldSvgCode', 'SVG Code (optional)')}
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        rows={4}
                        className='font-mono text-xs'
                        placeholder={t(
                          'cosplayerLevels.fieldSvgCodePlaceholder',
                          '<svg viewBox="0 0 160 160" ...>...</svg>'
                        )}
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
                    <div className='flex gap-2'>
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
                        size='sm'
                        className='shrink-0'
                        onClick={() => setFilePickerOpen(true)}
                      >
                        <FolderOpen className='mr-1.5 h-4 w-4' />
                        {t('cosplayerLevels.pickFileBtn', 'Choose File')}
                      </Button>
                    </div>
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
                          step='0.02'
                          min='1'
                          max='2'
                          value={field.value}
                          onChange={(e) =>
                            field.onChange(Number(e.target.value) || 1.3)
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
                  <FormItem className='flex items-center justify-between space-y-0 pt-1'>
                    <FormLabel>{t('cosplayerLevels.fieldIsActive')}</FormLabel>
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
        accept='image/*,.svg'
        title={t('cosplayerLevels.pickFileTitle', 'Select Frame Image / SVG')}
        value={watchedImageUrl}
        onValueChange={(url) => {
          frameForm.setValue('imageUrl', url || '', { shouldDirty: true })
        }}
      />
    </>
  )
}
