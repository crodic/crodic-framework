import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Loader2Icon, SaveIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import http from '@/lib/http'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { ImagePickerInput } from '@/components/forms/image-picker-input'
import { FormActions } from '@/components/layout/form-actions'
import { PageHeader, PageShell } from '@/components/layout/page-shell'
import type { CharacterDetail, SeriesOption } from './types'

export interface CharacterFormPayload {
  name: string
  slug?: string
  seriesId: string | null
  avatarUrl?: string
  bannerUrl?: string
  status: string
  isOfficial: boolean
  aliases: string[]
  translations: {
    vi?: { summary?: string }
    en?: { summary?: string }
  }
}

interface CharacterFormProps {
  initialData?: CharacterDetail
  isSubmitting?: boolean
  onSubmit: (payload: CharacterFormPayload) => void
}

const CHARACTER_STATUSES = ['active', 'pending', 'merged', 'banned'] as const

export function CharacterForm({
  initialData,
  isSubmitting = false,
  onSubmit,
}: CharacterFormProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const isEdit = Boolean(initialData)

  const [name, setName] = useState(initialData?.name ?? '')
  const [slug, setSlug] = useState(initialData?.slug ?? '')
  const [seriesId, setSeriesId] = useState<string>(
    initialData?.seriesId ?? 'none'
  )
  const [avatarUrl, setAvatarUrl] = useState(initialData?.avatarUrl ?? '')
  const [bannerUrl, setBannerUrl] = useState(initialData?.bannerUrl ?? '')
  const [status, setStatus] = useState<string>(initialData?.status ?? 'active')
  const [isOfficial, setIsOfficial] = useState(initialData?.isOfficial ?? true)
  const [aliasesText, setAliasesText] = useState(
    (initialData?.aliases ?? []).join(', ')
  )
  const [viSummary, setViSummary] = useState(
    initialData?.translations?.vi?.summary ?? ''
  )
  const [enSummary, setEnSummary] = useState(
    initialData?.translations?.en?.summary ?? ''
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

  useEffect(() => {
    if (!initialData) return
    setName(initialData.name ?? '')
    setSlug(initialData.slug ?? '')
    setSeriesId(initialData.seriesId ?? 'none')
    setAvatarUrl(initialData.avatarUrl ?? '')
    setBannerUrl(initialData.bannerUrl ?? '')
    setStatus(initialData.status ?? 'active')
    setIsOfficial(initialData.isOfficial ?? true)
    setAliasesText((initialData.aliases ?? []).join(', '))
    setViSummary(initialData.translations?.vi?.summary ?? '')
    setEnSummary(initialData.translations?.en?.summary ?? '')
  }, [initialData])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      toast.error(t('characters.messages.nameRequired'))
      return
    }

    onSubmit({
      name: name.trim(),
      slug: slug.trim() || undefined,
      seriesId: seriesId !== 'none' ? seriesId : null,
      avatarUrl: avatarUrl.trim() || undefined,
      bannerUrl: bannerUrl.trim() || undefined,
      status,
      isOfficial,
      aliases: aliasesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      translations: {
        ...(viSummary.trim() ? { vi: { summary: viSummary.trim() } } : {}),
        ...(enSummary.trim() ? { en: { summary: enSummary.trim() } } : {}),
      },
    })
  }

  const actions = (
    <FormActions>
      <Button
        type='button'
        variant='outline'
        onClick={() => navigate('/characters')}
        disabled={isSubmitting}
      >
        {t('characters.actions.cancel')}
      </Button>
      <Button type='submit' disabled={isSubmitting}>
        {isSubmitting ? (
          <Loader2Icon className='mr-2 size-4 animate-spin' />
        ) : (
          <SaveIcon className='mr-2 size-4' />
        )}
        {t('characters.actions.save')}
      </Button>
    </FormActions>
  )

  return (
    <form onSubmit={handleSubmit}>
      <PageShell>
        <PageHeader
          title={
            isEdit
              ? t('characters.editTitle', { name: initialData?.name })
              : t('characters.createTitle')
          }
          description={
            isEdit
              ? t('characters.editDescription')
              : t('characters.createDescription')
          }
          backTo='/characters'
          actions={actions}
        />

        <div className='grid gap-6 lg:grid-cols-3'>
          <div className='space-y-6 lg:col-span-2'>
            <Card>
              <CardHeader>
                <CardTitle>{t('characters.form.basicInfo')}</CardTitle>
                <CardDescription>
                  {t('characters.form.basicInfoDesc')}
                </CardDescription>
              </CardHeader>
              <CardContent className='space-y-4'>
                <div className='grid gap-4 sm:grid-cols-2'>
                  <div className='space-y-2'>
                    <Label htmlFor='character-name'>
                      {t('characters.form.name')}
                      <span className='text-destructive ms-1'>*</span>
                    </Label>
                    <Input
                      id='character-name'
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={t('characters.form.namePlaceholder')}
                      required
                    />
                  </div>
                  <div className='space-y-2'>
                    <Label htmlFor='character-slug'>
                      {t('characters.form.slug')}
                    </Label>
                    <Input
                      id='character-slug'
                      value={slug}
                      onChange={(e) => setSlug(e.target.value)}
                      placeholder={t('characters.form.slugPlaceholder')}
                    />
                  </div>
                </div>

                <div className='grid gap-4 sm:grid-cols-2'>
                  <div className='space-y-2'>
                    <Label>{t('characters.form.series')}</Label>
                    <Select value={seriesId} onValueChange={setSeriesId}>
                      <SelectTrigger className='w-full'>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value='none'>
                          {t('characters.form.noSeries')}
                        </SelectItem>
                        {seriesOptions.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className='space-y-2'>
                    <Label>{t('characters.form.status')}</Label>
                    <Select value={status} onValueChange={setStatus}>
                      <SelectTrigger className='w-full'>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {CHARACTER_STATUSES.map((st) => (
                          <SelectItem key={st} value={st}>
                            {t(`characters.statuses.${st}`)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className='flex items-center justify-between gap-4 rounded-lg border p-4'>
                  <div className='space-y-0.5'>
                    <Label htmlFor='character-official'>
                      {t('characters.form.isOfficial')}
                    </Label>
                    <p className='text-muted-foreground text-xs'>
                      {t('characters.form.isOfficialDesc')}
                    </p>
                  </div>
                  <Switch
                    id='character-official'
                    checked={isOfficial}
                    onCheckedChange={setIsOfficial}
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>
                  {t('characters.form.translationsSection')}
                </CardTitle>
                <CardDescription>
                  {t('characters.form.translationsSectionDesc')}
                </CardDescription>
              </CardHeader>
              <CardContent className='space-y-4'>
                <div className='space-y-2'>
                  <Label htmlFor='character-aliases'>
                    {t('characters.form.aliases')}
                  </Label>
                  <Input
                    id='character-aliases'
                    value={aliasesText}
                    onChange={(e) => setAliasesText(e.target.value)}
                    placeholder={t('characters.form.aliasesPlaceholder')}
                  />
                </div>

                <div className='grid gap-4 sm:grid-cols-2'>
                  <div className='space-y-2'>
                    <Label htmlFor='character-vi-summary'>
                      {t('characters.form.viSummary')}
                    </Label>
                    <Textarea
                      id='character-vi-summary'
                      rows={4}
                      value={viSummary}
                      onChange={(e) => setViSummary(e.target.value)}
                      placeholder={t('characters.form.viSummaryPlaceholder')}
                    />
                  </div>
                  <div className='space-y-2'>
                    <Label htmlFor='character-en-summary'>
                      {t('characters.form.enSummary')}
                    </Label>
                    <Textarea
                      id='character-en-summary'
                      rows={4}
                      value={enSummary}
                      onChange={(e) => setEnSummary(e.target.value)}
                      placeholder={t('characters.form.enSummaryPlaceholder')}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className='space-y-6'>
            <Card>
              <CardHeader>
                <CardTitle>{t('characters.form.mediaSection')}</CardTitle>
                <CardDescription>
                  {t('characters.form.mediaSectionDesc')}
                </CardDescription>
              </CardHeader>
              <CardContent className='space-y-6'>
                <ImagePickerInput
                  label={t('characters.form.avatarUrl')}
                  value={avatarUrl}
                  onChange={setAvatarUrl}
                />
                <ImagePickerInput
                  label={t('characters.form.bannerUrl')}
                  value={bannerUrl}
                  onChange={setBannerUrl}
                />
              </CardContent>
            </Card>
          </div>
        </div>

        <FormActions footer>
          <Button
            type='button'
            variant='outline'
            onClick={() => navigate('/characters')}
            disabled={isSubmitting}
          >
            {t('characters.actions.cancel')}
          </Button>
          <Button type='submit' disabled={isSubmitting}>
            {isSubmitting ? (
              <Loader2Icon className='mr-2 size-4 animate-spin' />
            ) : (
              <SaveIcon className='mr-2 size-4' />
            )}
            {t('characters.actions.save')}
          </Button>
        </FormActions>
      </PageShell>
    </form>
  )
}
