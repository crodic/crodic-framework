import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnFiltersState,
  type SortingState,
} from '@tanstack/react-table'
import { Award, FolderOpen, Loader2, Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { restApiErrorHandler } from '@/lib/rest-api-handler'
import { useBreadcrumb } from '@/hooks/use-breadcrumb'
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
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { DeleteAlertDialog } from '@/components/common/delete-alert-dialog'
import { DataTable } from '@/components/data-table/data-table'
import { DataTableToolbar } from '@/components/data-table/data-table-toolbar'
import { Main } from '@/components/layout/main'
import { PageHeader } from '@/components/layout/page-shell'
import { FilePickerDialog } from '@/pages/files/file-picker-dialog'
import { getAvatarFrameColumns } from './columns'
import { AdminFramePreview } from './frame-preview'
import {
  apiCreateAvatarFrame,
  apiDeleteAvatarFrame,
  apiGetCosplayerLevelConfig,
  apiUpdateAvatarFrame,
  type AdminAvatarFrameItem,
} from './queries'
import { avatarFrameFormSchema, type AvatarFrameFormValues } from './schema'

export function PageCosplayerLevels() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()

  useBreadcrumb([
    { title: t('navigation.kosume.title', 'Quản trị Kosume') },
    { title: t('navigation.kosume.cosplayerLevels', 'Khung Avatar') },
  ])

  const { data, isLoading } = useQuery({
    queryKey: ['admin-cosplayer-level-config'],
    queryFn: apiGetCosplayerLevelConfig,
  })

  const frames = useMemo(() => data?.frames ?? [], [data?.frames])

  const [sorting, setSorting] = useState<SortingState>([
    { id: 'sortOrder', desc: false },
  ])
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([])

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
      sortOrder: frames.length + 1,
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

  const columns = useMemo(
    () =>
      getAvatarFrameColumns({
        t,
        onEdit: openEditFrame,
        onDelete: (frame) => setDeletingFrame(frame),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t]
  )

  const table = useReactTable({
    data: frames,
    columns,
    state: {
      sorting,
      columnFilters,
    },
    initialState: {
      columnPinning: { right: ['actions'] },
      pagination: { pageIndex: 0, pageSize: 20 },
    },
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })

  return (
    <>
      <Main className='flex-1'>
        <div className='space-y-6'>
          <PageHeader
            title={
              <div className='flex items-center gap-2'>
                <Award className='text-primary size-6' aria-hidden='true' />
                <span>{t('cosplayerLevels.framesCardTitle')}</span>
              </div>
            }
            description={t('cosplayerLevels.framesCardDesc')}
            actions={
              <Button onClick={openCreateFrame}>
                <Plus className='mr-1.5 size-4' aria-hidden='true' />
                {t('cosplayerLevels.addFrameBtn')}
              </Button>
            }
          />

          <DataTable
            table={table}
            isFetching={isLoading}
            totalRows={frames.length}
          >
            <DataTableToolbar table={table} hideExport />
          </DataTable>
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
