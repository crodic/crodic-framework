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
import { getCharactersTableColumns } from './columns'
import {
  apiApproveAdminCharacter,
  apiDeleteAdminCharacter,
  apiMergeAdminCharacter,
  useDataAdminCharactersOverview,
} from './queries'
import { CharacterColumnKey, type CharacterSummary } from './schema'
import type { SeriesOption } from './types'

const characterFilterParsers = {
  name: parseAsString,
  seriesId: parseAsString,
  status: parseAsString,
} as const

export function PageCharactersOverview() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  useBreadcrumb([{ title: t('navigation.kosume.characters') }])

  const [mergeSource, setMergeSource] = useState<CharacterSummary | null>(null)
  const [mergeTargetId, setMergeTargetId] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<CharacterSummary | null>(
    null
  )

  const { data: seriesOptions = [] } = useQuery({
    queryKey: ['admin-series-options'],
    queryFn: async () => {
      const res = await http.get('/admin/series', {
        params: { limit: 200, sort: 'name' },
      })
      return (res.data?.data ?? []) as SeriesOption[]
    },
  })

  const approveMutation = useMutation({
    mutationFn: apiApproveAdminCharacter,
    onSuccess: () => {
      toast.success(t('characters.messages.approved'))
      queryClient.invalidateQueries({ queryKey: ['admin-characters'] })
    },
    onError: restApiErrorHandler,
  })

  const deleteMutation = useMutation({
    mutationFn: apiDeleteAdminCharacter,
    onSuccess: () => {
      toast.success(t('characters.messages.deleted'))
      setDeleteTarget(null)
      queryClient.invalidateQueries({ queryKey: ['admin-characters'] })
    },
    onError: restApiErrorHandler,
  })

  const mergeMutation = useMutation({
    mutationFn: async () => {
      if (!mergeSource || !mergeTargetId) return
      return apiMergeAdminCharacter(mergeSource.id, mergeTargetId)
    },
    onSuccess: () => {
      toast.success(t('characters.messages.merged'))
      setMergeSource(null)
      setMergeTargetId('')
      queryClient.invalidateQueries({ queryKey: ['admin-characters'] })
    },
    onError: restApiErrorHandler,
  })

  const { data: mergeOptions = [] } = useQuery({
    queryKey: ['admin-characters-merge-options'],
    enabled: Boolean(mergeSource),
    queryFn: async () => {
      const res = await http.get('/admin/characters', {
        params: { limit: 200, sort: 'name' },
      })
      return (res.data?.data ?? []) as CharacterSummary[]
    },
  })

  const columns = useMemo(
    () =>
      getCharactersTableColumns({
        t,
        seriesOptions,
        onView: (row) => navigate(`/characters/${row.id}/show`),
        onApprove: (row) => approveMutation.mutate(row.id),
        onEdit: (row) => navigate(`/characters/${row.id}/edit`),
        onMerge: (row) => {
          setMergeSource(row)
          setMergeTargetId('')
        },
        onDelete: (row) => setDeleteTarget(row),
      }),
    [approveMutation, navigate, seriesOptions, t]
  )

  const buildQuery: RestResourceQueryBuilderFn<typeof characterFilterParsers> =
    useCallback((builder, filter) => {
      if (filter.name) {
        builder.filter('search', filter.name)
      }
      if (filter.seriesId) {
        builder.filter('seriesId', filter.seriesId)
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
  } = useRestResourceTable<CharacterSummary, typeof characterFilterParsers>({
    columns,
    filterParsers: characterFilterParsers,
    queryHook: useDataAdminCharactersOverview,
    buildQuery,
    initialState: {
      columnPinning: { right: ['actions'] },
      sorting: [{ id: CharacterColumnKey.createdAt, desc: true }],
    },
  })

  return (
    <Main>
      <div className='space-y-6'>
        <PageHeader
          title={t('characters.title')}
          description={t('characters.description')}
          actions={
            <Button onClick={() => navigate('/characters/create')}>
              <PlusIcon className='mr-2 size-4' />
              {t('characters.actions.create')}
            </Button>
          }
        />

        <DataTable
          table={table}
          isFetching={isFetching}
          totalRows={meta?.totalItems ?? data.length}
          onClickRowAction={(row) => navigate(`/characters/${row.id}/show`)}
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
            <DialogTitle>{t('characters.merge.title')}</DialogTitle>
          </DialogHeader>
          <div className='space-y-4'>
            <p className='text-muted-foreground text-sm'>
              {t('characters.merge.description', {
                name: mergeSource?.name ?? '',
              })}
            </p>
            <div className='space-y-2'>
              <Label>{t('characters.merge.targetLabel')}</Label>
              <Select value={mergeTargetId} onValueChange={setMergeTargetId}>
                <SelectTrigger className='w-full'>
                  <SelectValue
                    placeholder={t('characters.merge.targetPlaceholder')}
                  />
                </SelectTrigger>
                <SelectContent>
                  {mergeOptions
                    .filter(
                      (c) => c.id !== mergeSource?.id && c.status !== 'merged'
                    )
                    .map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                        {c.series ? ` (${c.series.name})` : ''} ({c.status})
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant='outline' onClick={() => setMergeSource(null)}>
              {t('characters.actions.cancel')}
            </Button>
            <Button
              disabled={!mergeTargetId || mergeMutation.isPending}
              onClick={() => mergeMutation.mutate()}
            >
              {t('characters.actions.confirmMerge')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DeleteAlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        title={t('characters.delete.title')}
        description={t('characters.delete.description', {
          name: deleteTarget?.name ?? '',
        })}
        confirmText={t('characters.actions.delete')}
        cancelText={t('characters.actions.cancel')}
        isLoading={deleteMutation.isPending}
        handleDelete={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id)
        }}
      />
    </Main>
  )
}
