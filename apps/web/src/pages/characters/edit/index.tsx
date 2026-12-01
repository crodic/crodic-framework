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
import { CharacterForm, type CharacterFormPayload } from '../character-form'
import type { CharacterDetail } from '../types'

export function PageCharacterEdit() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { id } = useParams()

  const { data, isFetching } = useQuery({
    queryKey: ['admin-character-detail', id],
    enabled: Boolean(id),
    queryFn: async () => {
      const res = await http.get(`/admin/characters/${id}`)
      return res.data as CharacterDetail
    },
  })

  useBreadcrumb([
    { title: t('navigation.kosume.characters'), href: '/characters' },
    { title: data ? data.name : `#${id}` },
    { title: t('buttons.edit', 'Edit') },
  ])

  const mutation = useMutation({
    mutationFn: async (payload: CharacterFormPayload) => {
      const res = await http.patch(`/admin/characters/${id}`, payload)
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-characters'] })
      queryClient.invalidateQueries({
        queryKey: ['admin-character-detail', id],
      })
      toast.success(t('characters.messages.updated'))
      navigate('/characters')
    },
    onError: restApiErrorHandler,
  })

  if (isFetching) return <DataLoader />
  if (!id || !data) return <NotFoundError />

  return (
    <Main className='flex-1'>
      <CharacterForm
        initialData={data}
        isSubmitting={mutation.isPending}
        onSubmit={(payload) => mutation.mutate(payload)}
      />
    </Main>
  )
}
