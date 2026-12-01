import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import http from '@/lib/http'
import { restApiErrorHandler } from '@/lib/rest-api-handler'
import { useBreadcrumb } from '@/hooks/use-breadcrumb'
import { Main } from '@/components/layout/main'
import { CharacterForm, type CharacterFormPayload } from '../character-form'

export function PageCharacterCreate() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  useBreadcrumb([
    { title: t('navigation.kosume.characters'), href: '/characters' },
    { title: t('buttons.create', 'Create') },
  ])

  const mutation = useMutation({
    mutationFn: async (payload: CharacterFormPayload) => {
      const res = await http.post('/admin/characters', payload)
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-characters'] })
      toast.success(t('characters.messages.created'))
      navigate('/characters')
    },
    onError: restApiErrorHandler,
  })

  return (
    <Main className='flex-1'>
      <CharacterForm
        isSubmitting={mutation.isPending}
        onSubmit={(payload) => mutation.mutate(payload)}
      />
    </Main>
  )
}
