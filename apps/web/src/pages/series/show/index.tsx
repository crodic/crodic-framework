import { useState } from 'react'
import { format } from 'date-fns'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  BadgeCheckIcon,
  CheckCircle2Icon,
  EditIcon,
  TrashIcon,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { restApiErrorHandler } from '@/lib/rest-api-handler'
import { useBreadcrumb } from '@/hooks/use-breadcrumb'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { DeleteAlertDialog } from '@/components/common/delete-alert-dialog'
import { DescriptionItem, Descriptions } from '@/components/common/descriptions'
import DataLoader from '@/components/layout/data-loader'
import { Main } from '@/components/layout/main'
import { PageHeader, PageShell } from '@/components/layout/page-shell'
import { NotFoundError } from '@/pages/errors/not-found-error'
import {
  apiApproveAdminSeries,
  apiDeleteAdminSeries,
  useDataAdminSeriesDetail,
} from '../queries'

const STATUS_BADGE: Record<string, string> = {
  active: 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30',
  pending: 'bg-amber-500/15 text-amber-600 border-amber-500/30',
  banned: 'bg-rose-500/15 text-rose-600 border-rose-500/30',
  merged: 'bg-slate-500/15 text-slate-500 border-slate-500/30',
}

export function PageSeriesShow() {
  const { id = '' } = useParams()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)

  const { data, isFetching } = useDataAdminSeriesDetail(id)

  useBreadcrumb([
    { title: t('navigation.kosume.series'), href: '/series' },
    { title: data ? data.name : `#${id}` },
  ])

  const approveMutation = useMutation({
    mutationFn: () => apiApproveAdminSeries(id),
    onSuccess: () => {
      toast.success(t('series.messages.approved'))
      queryClient.invalidateQueries({ queryKey: ['admin-series'] })
      queryClient.invalidateQueries({ queryKey: ['admin-series-detail', id] })
    },
    onError: restApiErrorHandler,
  })

  const deleteMutation = useMutation({
    mutationFn: () => apiDeleteAdminSeries(id),
    onSuccess: () => {
      toast.success(t('series.messages.deleted'))
      queryClient.invalidateQueries({ queryKey: ['admin-series'] })
      navigate('/series')
    },
    onError: restApiErrorHandler,
  })

  if (isFetching) return <DataLoader />
  if (!id || !data) return <NotFoundError />

  return (
    <Main className='flex-1'>
      <PageShell>
        <PageHeader
          title={
            <div className='flex flex-wrap items-center gap-2'>
              <span>{data.name}</span>
              {data.isOfficial && (
                <BadgeCheckIcon className='text-primary size-5' />
              )}
              <Badge
                variant='outline'
                className={STATUS_BADGE[data.status] ?? ''}
              >
                {t(`series.statuses.${data.status}`, data.status)}
              </Badge>
            </div>
          }
          description={`/${data.slug}`}
          backTo='/series'
          actions={
            <div className='flex flex-wrap items-center gap-2'>
              {data.status === 'pending' && (
                <Button
                  variant='outline'
                  disabled={approveMutation.isPending}
                  onClick={() => approveMutation.mutate()}
                >
                  <CheckCircle2Icon className='mr-2 size-4 text-emerald-600' />
                  {t('series.actions.approve')}
                </Button>
              )}
              <Button onClick={() => navigate(`/series/${data.id}/edit`)}>
                <EditIcon className='mr-2 size-4' />
                {t('series.actions.edit')}
              </Button>
              <Button
                variant='destructive'
                onClick={() => setIsDeleteOpen(true)}
              >
                <TrashIcon className='mr-2 size-4' />
                {t('series.actions.delete')}
              </Button>
            </div>
          }
        />

        <div className='grid gap-6 lg:grid-cols-3'>
          <Card className='h-max lg:order-2'>
            <CardHeader>
              <CardTitle>{t('series.form.mediaSection')}</CardTitle>
            </CardHeader>
            <CardContent className='space-y-4'>
              {data.posterUrl ? (
                <div className='space-y-1.5'>
                  <p className='text-muted-foreground text-xs font-medium'>
                    {t('series.form.posterUrl')}
                  </p>
                  <img
                    src={data.posterUrl}
                    alt={data.name}
                    className='aspect-[3/4] w-full max-w-[240px] rounded-lg border object-cover'
                  />
                </div>
              ) : (
                <div className='bg-muted text-muted-foreground flex aspect-[3/4] w-full max-w-[240px] items-center justify-center rounded-lg border text-2xl font-bold'>
                  {data.name.slice(0, 2).toUpperCase()}
                </div>
              )}

              {data.bannerUrl && (
                <div className='space-y-1.5'>
                  <p className='text-muted-foreground text-xs font-medium'>
                    {t('series.form.bannerUrl')}
                  </p>
                  <img
                    src={data.bannerUrl}
                    alt={data.name}
                    className='aspect-video w-full rounded-lg border object-cover'
                  />
                </div>
              )}
            </CardContent>
          </Card>

          <div className='space-y-6 lg:order-1 lg:col-span-2'>
            <Card>
              <CardHeader>
                <CardTitle>{t('series.form.basicInfo')}</CardTitle>
              </CardHeader>
              <CardContent>
                <Descriptions>
                  <DescriptionItem
                    label={t('series.form.name')}
                    value={data.name}
                  />
                  <DescriptionItem
                    label={t('series.form.slug')}
                    value={`/${data.slug}`}
                  />
                  <DescriptionItem
                    label={t('series.form.mediaType')}
                    value={t(
                      `series.mediaTypes.${data.mediaType}`,
                      data.mediaType
                    )}
                  />
                  <DescriptionItem
                    label={t('series.form.status')}
                    value={t(`series.statuses.${data.status}`, data.status)}
                  />
                  <DescriptionItem
                    label={t('series.table.charactersHeader', 'Characters')}
                    value={String(data.charactersCount)}
                  />
                  <DescriptionItem
                    label={t('series.table.postsHeader', 'Posts')}
                    value={String(data.postsCount)}
                  />
                  <DescriptionItem
                    label={t('series.form.aliases')}
                    value={data.aliases?.length ? data.aliases.join(', ') : '—'}
                  />
                  <DescriptionItem
                    label={t('common.createdAt', 'Created At')}
                    value={
                      data.createdAt
                        ? format(new Date(data.createdAt), 'dd/MM/yyyy HH:mm')
                        : '—'
                    }
                  />
                </Descriptions>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t('series.form.translationsSection')}</CardTitle>
              </CardHeader>
              <CardContent className='space-y-4'>
                <div>
                  <p className='text-muted-foreground mb-1 text-xs font-medium'>
                    {t('series.form.viSummary')}
                  </p>
                  <p className='text-sm whitespace-pre-wrap'>
                    {data.translations?.vi?.summary || '—'}
                  </p>
                </div>
                <div>
                  <p className='text-muted-foreground mb-1 text-xs font-medium'>
                    {t('series.form.enSummary')}
                  </p>
                  <p className='text-sm whitespace-pre-wrap'>
                    {data.translations?.en?.summary || '—'}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </PageShell>

      <DeleteAlertDialog
        open={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
        title={t('series.delete.title')}
        description={t('series.delete.description', { name: data.name })}
        confirmText={t('series.actions.delete')}
        cancelText={t('series.actions.cancel')}
        isLoading={deleteMutation.isPending}
        handleDelete={() => deleteMutation.mutate()}
      />
    </Main>
  )
}
