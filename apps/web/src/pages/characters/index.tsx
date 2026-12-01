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
import type { CharacterRow } from './types'

const STATUS_BADGE: Record<string, string> = {
  active: 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30',
  pending: 'bg-amber-500/15 text-amber-600 border-amber-500/30',
  banned: 'bg-rose-500/15 text-rose-600 border-rose-500/30',
  merged: 'bg-slate-500/15 text-slate-500 border-slate-500/30',
}

export function PageCharactersOverview() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  useBreadcrumb([{ title: t('navigation.kosume.characters') }])

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [mergeSource, setMergeSource] = useState<CharacterRow | null>(null)
  const [mergeTargetId, setMergeTargetId] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<CharacterRow | null>(null)

  const { data: characters = [], isLoading } = useQuery({
    queryKey: ['admin-characters', search, statusFilter],
    queryFn: async () => {
      const params: Record<string, string | number> = {
        limit: 100,
        sort: '-createdAt',
      }
      if (search.trim()) params['filter[search]'] = search.trim()
      if (statusFilter !== 'all') params['filter[status]'] = statusFilter
      const res = await http.get('/admin/characters', { params })
      return (res.data?.data ?? []) as CharacterRow[]
    },
  })

  const approveMutation = useMutation({
    mutationFn: async (id: string) => {
      await http.patch(`/admin/characters/${id}`, {
        status: 'active',
        isOfficial: true,
      })
    },
    onSuccess: () => {
      toast.success(t('characters.messages.approved'))
      queryClient.invalidateQueries({ queryKey: ['admin-characters'] })
    },
    onError: restApiErrorHandler,
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await http.delete(`/admin/characters/${id}`)
    },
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
      await http.post(`/admin/characters/${mergeSource.id}/merge`, {
        targetId: mergeTargetId,
      })
    },
    onSuccess: () => {
      toast.success(t('characters.messages.merged'))
      setMergeSource(null)
      setMergeTargetId('')
      queryClient.invalidateQueries({ queryKey: ['admin-characters'] })
    },
    onError: restApiErrorHandler,
  })

  return (
    <Main>
      <div className='space-y-6'>
        <PageHeader
          title={t('characters.title')}
          description={t('characters.description')}
          actions={
            <Button onClick={() => navigate('/characters/create')}>
              <Plus className='mr-2 size-4' />
              {t('characters.actions.create')}
            </Button>
          }
        />

        <div className='flex flex-col gap-3 sm:flex-row sm:items-center'>
          <div className='relative flex-1'>
            <Search className='text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2' />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('characters.searchPlaceholder')}
              className='pl-9'
            />
          </div>
          <div className='w-full sm:w-56'>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className='w-full'>
                <SelectValue placeholder={t('characters.table.status')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='all'>
                  {t('characters.statusFilter.all')}
                </SelectItem>
                <SelectItem value='pending'>
                  {t('characters.statusFilter.pending')}
                </SelectItem>
                <SelectItem value='active'>
                  {t('characters.statusFilter.active')}
                </SelectItem>
                <SelectItem value='merged'>
                  {t('characters.statusFilter.merged')}
                </SelectItem>
                <SelectItem value='banned'>
                  {t('characters.statusFilter.banned')}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className='bg-card rounded-xl border'>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('characters.table.character')}</TableHead>
                <TableHead>{t('characters.table.series')}</TableHead>
                <TableHead>{t('characters.table.status')}</TableHead>
                <TableHead>{t('characters.table.stats')}</TableHead>
                <TableHead className='text-right'>
                  {t('characters.table.actions')}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className='py-10 text-center'>
                    {t('characters.table.loading')}
                  </TableCell>
                </TableRow>
              ) : characters.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className='text-muted-foreground py-10 text-center'
                  >
                    {t('characters.table.empty')}
                  </TableCell>
                </TableRow>
              ) : (
                characters.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <div className='flex items-center gap-3'>
                        {row.avatarUrl ? (
                          <img
                            src={row.avatarUrl}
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
                    <TableCell>
                      {row.series ? (
                        <Badge variant='secondary'>{row.series.name}</Badge>
                      ) : (
                        <span className='text-muted-foreground text-xs'>
                          {t('characters.table.standalone')}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant='outline'
                        className={STATUS_BADGE[row.status] ?? ''}
                      >
                        {t(`characters.statuses.${row.status}`, row.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className='text-muted-foreground text-sm'>
                      {t('characters.table.postsCount', {
                        count: row.postsCount,
                      })}{' '}
                      ·{' '}
                      {t('characters.table.cosplayersCount', {
                        count: row.cosplayersCount,
                      })}
                    </TableCell>
                    <TableCell className='text-right'>
                      <div className='flex items-center justify-end gap-1'>
                        {row.status === 'pending' && (
                          <Button
                            size='sm'
                            variant='outline'
                            onClick={() => approveMutation.mutate(row.id)}
                            title={t('characters.actions.approve')}
                          >
                            <CheckCircle2 className='mr-1 size-3.5 text-emerald-600' />
                            {t('characters.actions.approve')}
                          </Button>
                        )}
                        <Button
                          size='icon'
                          variant='ghost'
                          onClick={() => navigate(`/characters/${row.id}/edit`)}
                          title={t('characters.actions.edit')}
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
                          title={t('characters.actions.merge')}
                        >
                          <GitMerge className='size-4' />
                        </Button>
                        <Button
                          size='icon'
                          variant='ghost'
                          className='text-destructive'
                          onClick={() => setDeleteTarget(row)}
                          title={t('characters.actions.delete')}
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
                  {characters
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
