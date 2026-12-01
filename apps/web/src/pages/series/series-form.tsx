import { useEffect, useState } from 'react'
import { Loader2Icon, SaveIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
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
import type { SeriesDetail } from './types'

export interface SeriesFormPayload {
  name: string
  slug?: string
  mediaType: string
  posterUrl?: string
  bannerUrl?: string
  status: string
  isOfficial: boolean
  aliases: string[]
  translations: {
    vi?: { summary?: string }
    en?: { summary?: string }
  }
}

interface SeriesFormProps {
  initialData?: SeriesDetail
  isSubmitting?: boolean
  onSubmit: (payload: SeriesFormPayload) => void
}

const MEDIA_TYPES = [
  'anime',
  'game',
  'manga',
  'vtuber',
  'movie',
  'novel',
  'other',
] as const

const SERIES_STATUSES = ['active', 'pending', 'merged', 'banned'] as const

export function SeriesForm({
  initialData,
  isSubmitting = false,
  onSubmit,
}: SeriesFormProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const isEdit = Boolean(initialData)

  const [name, setName] = useState(initialData?.name ?? '')
  const [slug, setSlug] = useState(initialData?.slug ?? '')
  const [mediaType, setMediaType] = useState(initialData?.mediaType || 'other')
  const [posterUrl, setPosterUrl] = useState(initialData?.posterUrl ?? '')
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

  useEffect(() => {
    if (!initialData) return
    setName(initialData.name ?? '')
    setSlug(initialData.slug ?? '')
    setMediaType(initialData.mediaType || 'other')
    setPosterUrl(initialData.posterUrl ?? '')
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
      toast.error(t('series.messages.nameRequired'))
      return
    }

    onSubmit({
      name: name.trim(),
      slug: slug.trim() || undefined,
      mediaType,
      posterUrl: posterUrl.trim() || undefined,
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
        onClick={() => navigate('/series')}
        disabled={isSubmitting}
      >
        {t('series.actions.cancel')}
      </Button>
      <Button type='submit' disabled={isSubmitting}>
        {isSubmitting ? (
          <Loader2Icon className='mr-2 size-4 animate-spin' />
        ) : (
          <SaveIcon className='mr-2 size-4' />
        )}
        {t('series.actions.save')}
      </Button>
    </FormActions>
  )

  return (
    <form onSubmit={handleSubmit}>
      <PageShell>
        <PageHeader
          title={
            isEdit
              ? t('series.editTitle', { name: initialData?.name })
              : t('series.createTitle')
          }
          description={
            isEdit ? t('series.editDescription') : t('series.createDescription')
          }
          backTo='/series'
          actions={actions}
        />

        <div className='grid gap-6 lg:grid-cols-3'>
          <div className='space-y-6 lg:col-span-2'>
            <Card>
              <CardHeader>
                <CardTitle>{t('series.form.basicInfo')}</CardTitle>
                <CardDescription>
                  {t('series.form.basicInfoDesc')}
                </CardDescription>
              </CardHeader>
              <CardContent className='space-y-4'>
                <div className='grid gap-4 sm:grid-cols-2'>
                  <div className='space-y-2'>
                    <Label htmlFor='series-name'>
                      {t('series.form.name')}
                      <span className='text-destructive ms-1'>*</span>
                    </Label>
                    <Input
                      id='series-name'
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={t('series.form.namePlaceholder')}
                      required
                    />
                  </div>
                  <div className='space-y-2'>
                    <Label htmlFor='series-slug'>{t('series.form.slug')}</Label>
                    <Input
                      id='series-slug'
                      value={slug}
                      onChange={(e) => setSlug(e.target.value)}
                      placeholder={t('series.form.slugPlaceholder')}
                    />
                  </div>
                </div>

                <div className='grid gap-4 sm:grid-cols-2'>
                  <div className='space-y-2'>
                    <Label>{t('series.form.mediaType')}</Label>
                    <Select value={mediaType} onValueChange={setMediaType}>
                      <SelectTrigger className='w-full'>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {MEDIA_TYPES.map((mt) => (
                          <SelectItem key={mt} value={mt}>
                            {t(`series.mediaTypes.${mt}`)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className='space-y-2'>
                    <Label>{t('series.form.status')}</Label>
                    <Select value={status} onValueChange={setStatus}>
                      <SelectTrigger className='w-full'>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {SERIES_STATUSES.map((st) => (
                          <SelectItem key={st} value={st}>
                            {t(`series.statuses.${st}`)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className='flex items-center justify-between gap-4 rounded-lg border p-4'>
                  <div className='space-y-0.5'>
                    <Label htmlFor='series-official'>
                      {t('series.form.isOfficial')}
                    </Label>
                    <p className='text-muted-foreground text-xs'>
                      {t('series.form.isOfficialDesc')}
                    </p>
                  </div>
                  <Switch
                    id='series-official'
                    checked={isOfficial}
                    onCheckedChange={setIsOfficial}
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t('series.form.translationsSection')}</CardTitle>
                <CardDescription>
                  {t('series.form.translationsSectionDesc')}
                </CardDescription>
              </CardHeader>
              <CardContent className='space-y-4'>
                <div className='space-y-2'>
                  <Label htmlFor='series-aliases'>
                    {t('series.form.aliases')}
                  </Label>
                  <Input
                    id='series-aliases'
                    value={aliasesText}
                    onChange={(e) => setAliasesText(e.target.value)}
                    placeholder={t('series.form.aliasesPlaceholder')}
                  />
                </div>

                <div className='grid gap-4 sm:grid-cols-2'>
                  <div className='space-y-2'>
                    <Label htmlFor='series-vi-summary'>
                      {t('series.form.viSummary')}
                    </Label>
                    <Textarea
                      id='series-vi-summary'
                      rows={4}
                      value={viSummary}
                      onChange={(e) => setViSummary(e.target.value)}
                      placeholder={t('series.form.viSummaryPlaceholder')}
                    />
                  </div>
                  <div className='space-y-2'>
                    <Label htmlFor='series-en-summary'>
                      {t('series.form.enSummary')}
                    </Label>
                    <Textarea
                      id='series-en-summary'
                      rows={4}
                      value={enSummary}
                      onChange={(e) => setEnSummary(e.target.value)}
                      placeholder={t('series.form.enSummaryPlaceholder')}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className='space-y-6'>
            <Card>
              <CardHeader>
                <CardTitle>{t('series.form.mediaSection')}</CardTitle>
                <CardDescription>
                  {t('series.form.mediaSectionDesc')}
                </CardDescription>
              </CardHeader>
              <CardContent className='space-y-6'>
                <ImagePickerInput
                  label={t('series.form.posterUrl')}
                  value={posterUrl}
                  onChange={setPosterUrl}
                />
                <ImagePickerInput
                  label={t('series.form.bannerUrl')}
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
            onClick={() => navigate('/series')}
            disabled={isSubmitting}
          >
            {t('series.actions.cancel')}
          </Button>
          <Button type='submit' disabled={isSubmitting}>
            {isSubmitting ? (
              <Loader2Icon className='mr-2 size-4 animate-spin' />
            ) : (
              <SaveIcon className='mr-2 size-4' />
            )}
            {t('series.actions.save')}
          </Button>
        </FormActions>
      </PageShell>
    </form>
  )
}
