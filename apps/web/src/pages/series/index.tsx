import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  BadgeCheck,
  CheckCircle2,
  GitMerge,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import http from '@/lib/http'
import { restApiErrorHandler } from '@/lib/rest-api-handler'
import { useBreadcrumb } from '@/hooks/use-breadcrumb'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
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
import type { SeriesRow } from './types'

const STATUS_BADGE: Record<string, string> = {
  active: 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30',
  pending: 'bg-amber-500/15 text-amber-600 border-amber-500/30',
  banned: 'bg-rose-500/15 text-rose-600 border-rose-500/30',
  merged: 'bg-slate-500/15 text-slate-500 border-slate-500/30',
}

export function PageSeriesOverview() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  useBreadcrumb([{ title: t('navigation.kosume.series') }])

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [mergeSource, setMergeSource] = useState<SeriesRow | null>(null)
  const [mergeTargetId, setMergeTargetId] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<SeriesRow | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['admin-series', search, statusFilter],
    queryFn: async () => {
      const params: Record<string, string | number> = {
        limit: 100,
        sort: '-createdAt',
      }
      if (search.trim()) params['filter[search]'] = search.trim()
      if (statusFilter !== 'all') params['filter[status]'] = statusFilter
      const res = await http.get('/admin/series', { params })
      return (res.data?.data ?? []) as SeriesRow[]
    },
  })

  const seriesList = data ?? []

  const approveMutation = useMutation({
    mutationFn: async (id: string) => {
      await http.patch(`/admin/series/${id}`, {
        status: 'active',
        isOfficial: true,
      })
    },
    onSuccess: () => {
      toast.success(t('series.messages.approved'))
      queryClient.invalidateQueries({ queryKey: ['admin-series'] })
    },
    onError: restApiErrorHandler,
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await http.delete(`/admin/series/${id}`)
    },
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
      await http.post(`/admin/series/${mergeSource.id}/merge`, {
        targetId: mergeTargetId,
      })
    },
    onSuccess: () => {
      toast.success(t('series.messages.merged'))
      setMergeSource(null)
      setMergeTargetId('')
      queryClient.invalidateQueries({ queryKey: ['admin-series'] })
    },
    onError: restApiErrorHandler,
  })

  return (
    <Main>
      <div className='space-y-6'>
        <PageHeader
          title={t('series.title')}
          description={t('series.description')}
          actions={
            <Button onClick={() => navigate('/series/create')}>
              <Plus className='mr-2 size-4' />
              {t('series.actions.create')}
            </Button>
          }
        />

        <div className='flex flex-col gap-3 sm:flex-row sm:items-center'>
          <div className='relative flex-1'>
            <Search className='text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2' />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('series.searchPlaceholder')}
              className='pl-9'
            />
          </div>
          <div className='w-full sm:w-56'>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className='w-full'>
                <SelectValue placeholder={t('series.table.status')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='all'>
                  {t('series.statusFilter.all')}
                </SelectItem>
                <SelectItem value='pending'>
                  {t('series.statusFilter.pending')}
                </SelectItem>
                <SelectItem value='active'>
                  {t('series.statusFilter.active')}
                </SelectItem>
                <SelectItem value='merged'>
                  {t('series.statusFilter.merged')}
                </SelectItem>
                <SelectItem value='banned'>
                  {t('series.statusFilter.banned')}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className='bg-card rounded-xl border'>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('series.table.series')}</TableHead>
                <TableHead>{t('series.table.mediaType')}</TableHead>
                <TableHead>{t('series.table.status')}</TableHead>
                <TableHead>{t('series.table.stats')}</TableHead>
                <TableHead className='text-right'>
                  {t('series.table.actions')}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className='py-10 text-center'>
                    {t('series.table.loading')}
                  </TableCell>
                </TableRow>
              ) : seriesList.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className='text-muted-foreground py-10 text-center'
                  >
                    {t('series.table.empty')}
                  </TableCell>
                </TableRow>
              ) : (
                seriesList.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <div className='flex items-center gap-3'>
                        {row.posterUrl ? (
                          <img
                            src={row.posterUrl}
                            alt={row.name}
                            className='h-12 w-9 rounded object-cover'
                          />
                        ) : (
                          <div className='bg-muted text-muted-foreground flex h-12 w-9 items-center justify-center rounded text-xs font-semibold'>
                            {row.name.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <div className='flex items-center gap-1.5 font-medium'>
                            <span>{row.name}</span>
                            {row.isOfficial && (
                              <BadgeCheck className='text-primary size-4' />
                            )}
                          </div>
                          <p className='text-muted-foreground text-xs'>
                            /{row.slug}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className='uppercase'>
                      <Badge variant='outline'>{row.mediaType}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant='outline'
                        className={STATUS_BADGE[row.status] ?? ''}
                      >
                        {t(`series.statuses.${row.status}`, row.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className='text-muted-foreground text-sm'>
                      {t('series.table.charactersCount', {
                        count: row.charactersCount,
                      })}{' '}
                      ·{' '}
                      {t('series.table.postsCount', { count: row.postsCount })}
                    </TableCell>
                    <TableCell className='text-right'>
                      <div className='flex items-center justify-end gap-1'>
                        {row.status === 'pending' && (
                          <Button
                            size='sm'
                            variant='outline'
                            onClick={() => approveMutation.mutate(row.id)}
                            title={t('series.actions.approve')}
                          >
                            <CheckCircle2 className='mr-1 size-3.5 text-emerald-600' />
                            {t('series.actions.approve')}
                          </Button>
                        )}
                        <Button
                          size='icon'
                          variant='ghost'
                          onClick={() => navigate(`/series/${row.id}/edit`)}
                          title={t('series.actions.edit')}
                        >
                          <Pencil className='size-4' />
                        </Button>
                        <Button
                          size='icon'
                          variant='ghost'
                          onClick={() => {
                            setMergeSource(row)
                            setMergeTargetId('')
                          }}
                          title={t('series.actions.merge')}
                        >
                          <GitMerge className='size-4' />
                        </Button>
                        <Button
                          size='icon'
                          variant='ghost'
                          className='text-destructive'
                          onClick={() => setDeleteTarget(row)}
                          title={t('series.actions.delete')}
                        >
                          <Trash2 className='size-4' />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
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
                  {seriesList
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
