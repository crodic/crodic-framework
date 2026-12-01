import { useCallback, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { PlusIcon } from 'lucide-react'
import { parseAsString } from 'nuqs'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import http from '@/lib/http'
import { restApiErrorHandler } from '@/lib/rest-api-handler'
import { useBreadcrumb } from '@/hooks/use-breadcrumb'
import {
  useRestResourceTable,
  type RestResourceQueryBuilderFn,
} from '@/hooks/use-rest-resource-table'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { DeleteAlertDialog } from '@/components/common/delete-alert-dialog'
import { DataTable } from '@/components/data-table/data-table'
import { DataTableSortList } from '@/components/data-table/data-table-sort-list'
import { DataTableToolbar } from '@/components/data-table/data-table-toolbar'
import { Main } from '@/components/layout/main'
import { PageHeader } from '@/components/layout/page-shell'
import { getSeriesTableColumns } from './columns'
import {
  apiApproveAdminSeries,
  apiDeleteAdminSeries,
  apiMergeAdminSeries,
  useDataAdminSeriesOverview,
} from './queries'
import { SeriesColumnKey, type SeriesSummary } from './schema'

const seriesFilterParsers = {
  name: parseAsString,
  mediaType: parseAsString,
  status: parseAsString,
} as const

export function PageSeriesOverview() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  useBreadcrumb([{ title: t('navigation.kosume.series') }])

  const [mergeSource, setMergeSource] = useState<SeriesSummary | null>(null)
  const [mergeTargetId, setMergeTargetId] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<SeriesSummary | null>(null)

  const approveMutation = useMutation({
    mutationFn: apiApproveAdminSeries,
    onSuccess: () => {
      toast.success(t('series.messages.approved'))
      queryClient.invalidateQueries({ queryKey: ['admin-series'] })
    },
    onError: restApiErrorHandler,
  })

  const deleteMutation = useMutation({
    mutationFn: apiDeleteAdminSeries,
    onSuccess: () => {
      toast.success(t('series.messages.deleted'))
      setDeleteTarget(null)
      queryClient.invalidateQueries({ queryKey: ['admin-series'] })
    },
    onError: restApiErrorHandler,
  })

  const mergeMutation = useMutation({
    mutationFn: async () => {
      if (!mergeSource || !mergeTargetId) return
      return apiMergeAdminSeries(mergeSource.id, mergeTargetId)
    },
    onSuccess: () => {
      toast.success(t('series.messages.merged'))
      setMergeSource(null)
      setMergeTargetId('')
      queryClient.invalidateQueries({ queryKey: ['admin-series'] })
    },
    onError: restApiErrorHandler,
  })

  const { data: mergeOptions = [] } = useQuery({
    queryKey: ['admin-series-merge-options'],
    enabled: Boolean(mergeSource),
    queryFn: async () => {
      const res = await http.get('/admin/series', {
        params: { limit: 200, sort: 'name' },
      })
      return (res.data?.data ?? []) as SeriesSummary[]
    },
  })

  const columns = useMemo(
    () =>
      getSeriesTableColumns({
        t,
        onView: (row) => navigate(`/series/${row.id}/show`),
        onApprove: (row) => approveMutation.mutate(row.id),
        onEdit: (row) => navigate(`/series/${row.id}/edit`),
        onMerge: (row) => {
          setMergeSource(row)
          setMergeTargetId('')
        },
        onDelete: (row) => setDeleteTarget(row),
      }),
    [approveMutation, navigate, t]
  )

  const buildQuery: RestResourceQueryBuilderFn<typeof seriesFilterParsers> =
    useCallback((builder, filter) => {
      if (filter.name) {
        builder.filter('search', filter.name)
      }
      if (filter.mediaType) {
        builder.filter('mediaType', filter.mediaType)
      }
      if (filter.status) {
        builder.filter('status', filter.status)
      }
    }, [])

  const {
    table,
    data = [],
    meta,
    isFetching,
  } = useRestResourceTable<SeriesSummary, typeof seriesFilterParsers>({
    columns,
    filterParsers: seriesFilterParsers,
    queryHook: useDataAdminSeriesOverview,
    buildQuery,
    initialState: {
      columnPinning: { right: ['actions'] },
      sorting: [{ id: SeriesColumnKey.createdAt, desc: true }],
    },
  })

  return (
    <Main>
      <div className='space-y-6'>
        <PageHeader
          title={t('series.title')}
          description={t('series.description')}
          actions={
            <Button onClick={() => navigate('/series/create')}>
              <PlusIcon className='mr-2 size-4' />
              {t('series.actions.create')}
            </Button>
          }
        />

        <DataTable
          table={table}
          isFetching={isFetching}
          totalRows={meta?.totalItems ?? data.length}
          onClickRowAction={(row) => navigate(`/series/${row.id}/show`)}
        >
          <DataTableToolbar table={table}>
            <DataTableSortList table={table} />
          </DataTableToolbar>
        </DataTable>
      </div>

      <Dialog
        open={Boolean(mergeSource)}
        onOpenChange={(open) => {
          if (!open) setMergeSource(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('series.merge.title')}</DialogTitle>
          </DialogHeader>
          <div className='space-y-4'>
            <p className='text-muted-foreground text-sm'>
              {t('series.merge.description', { name: mergeSource?.name ?? '' })}
            </p>
            <div className='space-y-2'>
              <Label>{t('series.merge.targetLabel')}</Label>
              <Select value={mergeTargetId} onValueChange={setMergeTargetId}>
                <SelectTrigger className='w-full'>
                  <SelectValue
                    placeholder={t('series.merge.targetPlaceholder')}
                  />
                </SelectTrigger>
                <SelectContent>
                  {mergeOptions
                    .filter(
                      (s) => s.id !== mergeSource?.id && s.status !== 'merged'
                    )
                    .map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name} ({s.status})
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant='outline' onClick={() => setMergeSource(null)}>
              {t('series.actions.cancel')}
            </Button>
            <Button
              disabled={!mergeTargetId || mergeMutation.isPending}
              onClick={() => mergeMutation.mutate()}
            >
              {t('series.actions.confirmMerge')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DeleteAlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        title={t('series.delete.title')}
        description={t('series.delete.description', {
          name: deleteTarget?.name ?? '',
        })}
        confirmText={t('series.actions.delete')}
        cancelText={t('series.actions.cancel')}
        isLoading={deleteMutation.isPending}
        handleDelete={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id)
        }}
      />
    </Main>
  )
}
