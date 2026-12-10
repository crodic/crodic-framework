import { useEffect, useMemo } from 'react'
import { useFieldArray, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { ColumnDef } from '@/types/table'
import { Crown, Info, Loader2, Save } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { restApiErrorHandler } from '@/lib/rest-api-handler'
import { useDataTable } from '@/hooks/use-data-table'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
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
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { DataTable } from '@/components/data-table/data-table'
import { DataTableColumnHeader } from '@/components/data-table/data-table-column-header'
import { AdminFramePreview } from '@/pages/cosplayer-levels/frame-preview'
import {
  apiGetCosplayerLevelConfig,
  apiUpdateCosplayerLevelConfig,
} from '@/pages/cosplayer-levels/queries'
import {
  levelConfigFormSchema,
  type LevelConfigFormValues,
} from '@/pages/cosplayer-levels/schema'

type LevelRowItem = LevelConfigFormValues['levels'][number] & { id: string }

export function CosplayerLevelSettingsSection() {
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

  const frames = useMemo(() => data?.frames ?? [], [data?.frames])

  const columns = useMemo<ColumnDef<LevelRowItem>[]>(
    () => [
      {
        id: 'level',
        accessorFn: (row) => row.level,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            label={t('cosplayerLevels.colLevel')}
          />
        ),
        cell: ({ row }) => (
          <span className='font-semibold tabular-nums'>
            Lv.{row.original.level}
          </span>
        ),
        enableSorting: false,
      },
      {
        id: 'minExp',
        accessorFn: (row) => row.minExp,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            label={t('cosplayerLevels.colMinExp')}
          />
        ),
        cell: ({ row }) => {
          const idx = row.original.level - 1
          return (
            <FormField
              control={levelForm.control}
              name={`levels.${idx}.minExp`}
              render={({ field }) => (
                <FormItem className='space-y-0'>
                  <FormControl>
                    <Input
                      type='number'
                      min={0}
                      disabled={row.original.level === 1}
                      value={field.value}
                      onChange={(e) =>
                        field.onChange(
                          Math.max(0, Math.floor(Number(e.target.value) || 0))
                        )
                      }
                      className='w-36 tabular-nums'
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          )
        },
        enableSorting: false,
      },
      {
        id: 'title',
        accessorFn: (row) => row.title,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            label={t('cosplayerLevels.colTitle')}
          />
        ),
        cell: ({ row }) => {
          const idx = row.original.level - 1
          return (
            <FormField
              control={levelForm.control}
              name={`levels.${idx}.title`}
              render={({ field }) => (
                <FormItem className='space-y-0'>
                  <FormControl>
                    <Input {...field} className='min-w-[180px]' />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          )
        },
        enableSorting: false,
      },
      {
        id: 'frameId',
        accessorFn: (row) => row.frameId ?? '',
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            label={t('cosplayerLevels.colFrame')}
          />
        ),
        cell: ({ row }) => {
          const idx = row.original.level - 1
          return (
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
                        scaleRatio={selectedFrame?.scaleRatio}
                        size={40}
                      />
                      <Select
                        value={field.value || 'none'}
                        onValueChange={(val) =>
                          field.onChange(val === 'none' ? null : val)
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
                            {t('cosplayerLevels.unassignedOption')}
                          </SelectItem>
                          {frames.map((f) => (
                            <SelectItem key={f.id} value={f.id}>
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
          )
        },
        enableSorting: false,
      },
    ],
    [frames, levelForm, t]
  )

  const { table } = useDataTable({
    mode: 'client',
    data: levelFields,
    columns,
    getRowId: (row) => String(row.level),
    initialState: { pagination: { pageIndex: 0, pageSize: 50 } },
    queryKeys: {
      page: 'levelPage',
      perPage: 'levelPageSize',
      sort: 'levelSort',
    },
  })

  return (
    <Form {...levelForm}>
      <form
        onSubmit={levelForm.handleSubmit((values) =>
          saveConfigMutation.mutate(values)
        )}
      >
        <Card>
          <CardHeader className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
            <div className='space-y-1'>
              <div className='flex items-center gap-2'>
                <Crown className='text-primary size-5' aria-hidden='true' />
                <CardTitle>{t('cosplayerLevels.configCardTitle')}</CardTitle>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type='button'
                      aria-label={t('cosplayerLevels.expFormulaTooltipTitle')}
                      className='text-muted-foreground hover:text-foreground inline-flex size-5 items-center justify-center rounded-full transition-colors'
                    >
                      <Info className='size-4' aria-hidden='true' />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent className='max-w-xs space-y-1 p-3 text-xs'>
                    <p className='font-semibold'>
                      {t('cosplayerLevels.expFormulaTooltipTitle')}
                    </p>
                    <ul className='list-disc space-y-0.5 pl-4'>
                      <li>{t('cosplayerLevels.expRules.postPublish')}</li>
                      <li>{t('cosplayerLevels.expRules.postLike')}</li>
                      <li>{t('cosplayerLevels.expRules.followerGain')}</li>
                      <li>{t('cosplayerLevels.expRules.verified')}</li>
                      <li>{t('cosplayerLevels.expRules.featured')}</li>
                      <li>{t('cosplayerLevels.expRules.adminAdjust')}</li>
                    </ul>
                  </TooltipContent>
                </Tooltip>
              </div>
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

          <CardContent className='space-y-4'>
            <div className='bg-muted/40 text-muted-foreground flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs'>
              <Info
                className='text-primary mt-0.5 size-4 shrink-0'
                aria-hidden='true'
              />
              <div className='space-y-0.5'>
                <span className='text-foreground font-medium'>
                  {t('cosplayerLevels.expFormulaTooltipTitle')}:{' '}
                </span>
                <span>{t('cosplayerLevels.expFormulaInlineSummary')}</span>
              </div>
            </div>

            <DataTable
              table={table}
              isFetching={isLoading}
              hidePagination
              totalRows={levelFields.length}
            />
          </CardContent>
        </Card>
      </form>
    </Form>
  )
}
