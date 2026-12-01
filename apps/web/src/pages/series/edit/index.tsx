import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import http from '@/lib/http'
import { restApiErrorHandler } from '@/lib/rest-api-handler'
import { useBreadcrumb } from '@/hooks/use-breadcrumb'
import DataLoader from '@/components/layout/data-loader'
import { Main } from '@/components/layout/main'
import { NotFoundError } from '@/pages/errors/not-found-error'
import { SeriesForm, type SeriesFormPayload } from '../series-form'
import type { SeriesDetail } from '../types'

export function PageSeriesEdit() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { id } = useParams()

  const { data, isFetching } = useQuery({
    queryKey: ['admin-series-detail', id],
    enabled: Boolean(id),
    queryFn: async () => {
      const res = await http.get(`/admin/series/${id}`)
      return res.data as SeriesDetail
    },
  })

  useBreadcrumb([
    { title: t('navigation.kosume.series'), href: '/series' },
    { title: data ? data.name : `#${id}` },
    { title: t('buttons.edit', 'Edit') },
  ])

  const mutation = useMutation({
    mutationFn: async (payload: SeriesFormPayload) => {
      const res = await http.patch(`/admin/series/${id}`, payload)
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-series'] })
      queryClient.invalidateQueries({ queryKey: ['admin-series-detail', id] })
      toast.success(t('series.messages.updated'))
      navigate('/series')
    },
    onError: restApiErrorHandler,
  })

  if (isFetching) return <DataLoader />
  if (!id || !data) return <NotFoundError />

  return (
    <Main className='flex-1'>
      <SeriesForm
        initialData={data}
        isSubmitting={mutation.isPending}
        onSubmit={(payload) => mutation.mutate(payload)}
      />
    </Main>
  )
}
