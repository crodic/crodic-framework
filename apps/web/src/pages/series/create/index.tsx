import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import http from '@/lib/http'
import { restApiErrorHandler } from '@/lib/rest-api-handler'
import { useBreadcrumb } from '@/hooks/use-breadcrumb'
import { Main } from '@/components/layout/main'
import { SeriesForm, type SeriesFormPayload } from '../series-form'

export function PageSeriesCreate() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  useBreadcrumb([
    { title: t('navigation.kosume.series'), href: '/series' },
    { title: t('buttons.create', 'Create') },
  ])

  const mutation = useMutation({
    mutationFn: async (payload: SeriesFormPayload) => {
      const res = await http.post('/admin/series', payload)
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-series'] })
      toast.success(t('series.messages.created'))
      navigate('/series')
    },
    onError: restApiErrorHandler,
  })

  return (
    <Main className='flex-1'>
      <SeriesForm
        isSubmitting={mutation.isPending}
        onSubmit={(payload) => mutation.mutate(payload)}
      />
    </Main>
  )
}
