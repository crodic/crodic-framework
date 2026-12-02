import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { useFieldArray, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { GlobeIcon, Loader2Icon, SaveIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { ImagePickerInput } from '@/components/forms/image-picker-input'
import { FormActions } from '@/components/layout/form-actions'
import { PageHeader, PageShell } from '@/components/layout/page-shell'
import {
  cmsPageFormSchema,
  DEFAULT_PAGE_CONTENT,
  type CmsPageFormSchema,
  type CmsPageSchema,
} from './schema'

const TiptapEditor = lazy(() => import('@/components/editor/tiptap-editor'))

type CmsPageFormProps = {
  initialData?: CmsPageSchema
  isSubmitting?: boolean
  onSubmit: (data: CmsPageFormSchema) => void
}

const LOCALES = [
  { value: 'en', label: 'English' },
  { value: 'vi', label: 'Tiếng Việt' },
] as const

export function CmsPageForm({
  initialData,
  isSubmitting = false,
  onSubmit,
}: CmsPageFormProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()

  const [currentLocale, setCurrentLocale] = useState<string>('en')

  const defaultTranslations = LOCALES.map((l) => {
    const existing = initialData?.translations?.find(
      (item) => item.locale === l.value
    )
    return {
      locale: l.value,
      title: existing?.title ?? '',
      slug: existing?.slug ?? '',
      content:
        existing?.content ?? (l.value === 'en' ? DEFAULT_PAGE_CONTENT : ''),
      seoTitle: existing?.seoTitle ?? '',
      seoDescription: existing?.seoDescription ?? '',
      seoKeywords: existing?.seoKeywords ?? '',
      ogTitle: existing?.ogTitle ?? '',
      ogDescription: existing?.ogDescription ?? '',
      ogImage: existing?.ogImage ?? '',
      canonicalUrl: existing?.canonicalUrl ?? '',
      robots: existing?.robots ?? '',
    }
  })

  const form = useForm<CmsPageFormSchema>({
    resolver: zodResolver(cmsPageFormSchema),
    defaultValues: {
      status: initialData?.status ?? 'draft',
      translations: defaultTranslations,
    },
  })

  useEffect(() => {
    if (initialData) {
      const updatedTranslations = LOCALES.map((l) => {
        const existing = initialData.translations?.find(
          (item) => item.locale === l.value
        )
        return {
          locale: l.value,
          title: existing?.title ?? '',
          slug: existing?.slug ?? '',
          content:
            existing?.content ?? (l.value === 'en' ? DEFAULT_PAGE_CONTENT : ''),
          seoTitle: existing?.seoTitle ?? '',
          seoDescription: existing?.seoDescription ?? '',
          seoKeywords: existing?.seoKeywords ?? '',
          ogTitle: existing?.ogTitle ?? '',
          ogDescription: existing?.ogDescription ?? '',
          ogImage: existing?.ogImage ?? '',
          canonicalUrl: existing?.canonicalUrl ?? '',
          robots: existing?.robots ?? '',
        }
      })
      form.reset({
        status: initialData.status ?? 'draft',
        translations: updatedTranslations,
      })
    }
  }, [initialData, form])

  const { fields } = useFieldArray({
    control: form.control,
    name: 'translations',
  })

  const currentTranslationIndex = fields.findIndex(
    (f) => f.locale === currentLocale
  )

  const watchedTranslations = useWatch({
    control: form.control,
    name: 'translations',
  })

  const handleSubmit = form.handleSubmit((data) => {
    const validTranslations = data.translations.filter(
      (item) =>
        item.title && item.content && item.content !== DEFAULT_PAGE_CONTENT
    )

    if (validTranslations.length === 0) {
      toast.error(
        t(
          'cmsPages.message.atLeastOneTranslation',
          'At least one translation must have both Title and Content'
        )
      )
      return
    }

    for (const [index, item] of data.translations.entries()) {
      const hasTitle = !!item.title
      const hasContent = !!item.content && item.content !== DEFAULT_PAGE_CONTENT

      if (hasTitle && !hasContent) {
        form.setError(`translations.${index}.content`, {
          type: 'manual',
          message: 'Content is required',
        })
        toast.error(
          t('cmsPages.message.missingContent', {
            locale: item.locale.toUpperCase(),
            defaultValue: `Please provide content for ${item.locale.toUpperCase()} translation`,
          })
        )
        return
      }
      if (hasContent && !hasTitle) {
        form.setError(`translations.${index}.title`, {
          type: 'manual',
          message: 'Title is required',
        })
        toast.error(
          t('cmsPages.message.missingTitle', {
            locale: item.locale.toUpperCase(),
            defaultValue: `Please provide title for ${item.locale.toUpperCase()} translation`,
          })
        )
        return
      }
    }

    const cleanedTranslations = validTranslations.map((item) => ({
      locale: item.locale,
      title: item.title!.trim(),
      slug: item.slug?.trim() || undefined,
      content: item.content!,
      seoTitle: item.seoTitle?.trim() || undefined,
      seoDescription: item.seoDescription?.trim() || undefined,
      seoKeywords: item.seoKeywords?.trim() || undefined,
      ogTitle: item.ogTitle?.trim() || undefined,
      ogDescription: item.ogDescription?.trim() || undefined,
      ogImage: item.ogImage?.trim() || undefined,
      canonicalUrl: item.canonicalUrl?.trim() || undefined,
      robots: item.robots?.trim() || undefined,
    }))

    onSubmit({
      ...data,
      translations: cleanedTranslations as any,
    })
  })

  const currentSlug = watchedTranslations?.[currentTranslationIndex]?.slug

  const headerActions = (
    <FormActions>
      <Button
        variant='outline'
        type='button'
        onClick={() => navigate('/cms-pages')}
        disabled={isSubmitting}
      >
        {t('buttons.cancel')}
      </Button>
      <Button type='submit' disabled={isSubmitting}>
        {isSubmitting ? (
          <Loader2Icon
            className='mr-2 size-4 animate-spin'
            aria-hidden='true'
          />
        ) : (
          <SaveIcon className='mr-2 size-4' aria-hidden='true' />
        )}
        {t('buttons.save')}
      </Button>
    </FormActions>
  )

  return (
    <Form {...form}>
      <form onSubmit={handleSubmit}>
        <PageShell>
          <PageHeader
            title={
              initialData
                ? t('cmsPages.form.editTitle')
                : t('cmsPages.form.createTitle')
            }
            description={
              currentSlug ? `/${currentSlug}` : t('cmsPages.form.draftPage')
            }
            backTo='/cms-pages'
            actions={headerActions}
          />

          <div className='grid gap-6 lg:grid-cols-3'>
            <div className='min-w-0 space-y-6 lg:col-span-2'>
              <Card>
                <CardHeader className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
                  <div>
                    <CardTitle>{t('cmsPages.form.content')}</CardTitle>
                    <CardDescription>
                      {t('cmsPages.form.locale')}:{' '}
                      {LOCALES.find((l) => l.value === currentLocale)?.label}
                    </CardDescription>
                  </div>
                  <div className='flex flex-wrap items-center gap-2'>
                    {LOCALES.map((loc, idx) => {
                      const tr = watchedTranslations?.[idx]
                      const isFilled = Boolean(
                        tr?.title?.trim() ||
                        (tr?.content && tr.content !== DEFAULT_PAGE_CONTENT)
                      )
                      const isActive = currentLocale === loc.value
                      return (
                        <Button
                          key={loc.value}
                          type='button'
                          size='sm'
                          variant={isActive ? 'default' : 'outline'}
                          onClick={() => setCurrentLocale(loc.value)}
                          className='gap-1.5'
                        >
                          <GlobeIcon className='size-3.5' />
                          <span>{loc.label}</span>
                          {isFilled && (
                            <Badge
                              variant={isActive ? 'secondary' : 'outline'}
                              className='px-1 py-0 text-[10px]'
                            >
                              ✓
                            </Badge>
                          )}
                        </Button>
                      )
                    })}
                  </div>
                </CardHeader>
                <CardContent className='space-y-4'>
                  <div className='grid gap-4 sm:grid-cols-2'>
                    <FormField
                      control={form.control}
                      name={`translations.${currentTranslationIndex}.title`}
                      render={({ field }) => (
                        <FormItem>
                          <RequiredLabel required>
                            {t('cmsPages.form.title')}
                          </RequiredLabel>
                          <FormControl>
                            <Input {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name={`translations.${currentTranslationIndex}.slug`}
                      render={({ field }) => (
                        <FormItem>
                          <RequiredLabel>
                            {t('cmsPages.form.slug')}
                          </RequiredLabel>
                          <FormControl>
                            <Input placeholder='about-us' {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name={`translations.${currentTranslationIndex}.content`}
                    render={({ field }) => (
                      <FormItem className='space-y-2'>
                        <RequiredLabel>
                          {t('cmsPages.form.content')}
                        </RequiredLabel>
                        <FormControl>
                          <Suspense
                            fallback={
                              <Skeleton className='min-h-80 w-full rounded-lg' />
                            }
                          >
                            <TiptapEditor
                              output='html'
                              content={field.value}
                              onChangeContent={field.onChange}
                              disabled={isSubmitting}
                              className={cn(
                                form.formState.errors.translations?.[
                                  currentTranslationIndex
                                ]?.content &&
                                  'border-destructive ring-destructive rounded-lg ring-1'
                              )}
                            />
                          </Suspense>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </CardContent>
              </Card>
            </div>

            <div className='space-y-6'>
              <Card>
                <CardHeader>
                  <CardTitle>{t('cmsPages.form.settings')}</CardTitle>
                </CardHeader>
                <CardContent className='space-y-4'>
                  <FormField
                    control={form.control}
                    name='status'
                    render={({ field }) => (
                      <FormItem>
                        <RequiredLabel>
                          {t('cmsPages.form.status')}
                        </RequiredLabel>
                        <Select
                          onValueChange={field.onChange}
                          defaultValue={field.value}
                          value={field.value}
                        >
                          <FormControl>
                            <SelectTrigger className='w-full'>
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value='draft'>
                              {t('cmsPages.form.statusDraft')}
                            </SelectItem>
                            <SelectItem value='published'>
                              {t('cmsPages.form.statusPublished')}
                            </SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>{t('cmsPages.form.seo')}</CardTitle>
                </CardHeader>
                <CardContent>
                  <Tabs defaultValue='meta' className='space-y-4'>
                    <TabsList className='grid w-full grid-cols-2'>
                      <TabsTrigger value='meta'>Meta</TabsTrigger>
                      <TabsTrigger value='social'>Open Graph</TabsTrigger>
                    </TabsList>

                    <TabsContent value='meta' className='space-y-4'>
                      <FormField
                        control={form.control}
                        name={`translations.${currentTranslationIndex}.seoTitle`}
                        render={({ field }) => (
                          <FormItem>
                            <RequiredLabel>
                              {t('cmsPages.form.seoTitle')}
                            </RequiredLabel>
                            <FormControl>
                              <Input {...field} value={field.value || ''} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name={`translations.${currentTranslationIndex}.seoDescription`}
                        render={({ field }) => (
                          <FormItem>
                            <RequiredLabel>
                              {t('cmsPages.form.seoDescription')}
                            </RequiredLabel>
                            <FormControl>
                              <Textarea
                                rows={3}
                                {...field}
                                value={field.value || ''}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name={`translations.${currentTranslationIndex}.seoKeywords`}
                        render={({ field }) => (
                          <FormItem>
                            <RequiredLabel>
                              {t('cmsPages.form.seoKeywords')}
                            </RequiredLabel>
                            <FormControl>
                              <Input {...field} value={field.value || ''} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name={`translations.${currentTranslationIndex}.canonicalUrl`}
                        render={({ field }) => (
                          <FormItem>
                            <RequiredLabel>
                              {t('cmsPages.form.canonicalUrl')}
                            </RequiredLabel>
                            <FormControl>
                              <Input {...field} value={field.value || ''} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name={`translations.${currentTranslationIndex}.robots`}
                        render={({ field }) => (
                          <FormItem>
                            <RequiredLabel>
                              {t('cmsPages.form.robots')}
                            </RequiredLabel>
                            <FormControl>
                              <Input {...field} value={field.value || ''} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </TabsContent>

                    <TabsContent value='social' className='space-y-4'>
                      <FormField
                        control={form.control}
                        name={`translations.${currentTranslationIndex}.ogTitle`}
                        render={({ field }) => (
                          <FormItem>
                            <RequiredLabel>
                              {t('cmsPages.form.ogTitle')}
                            </RequiredLabel>
                            <FormControl>
                              <Input {...field} value={field.value || ''} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name={`translations.${currentTranslationIndex}.ogDescription`}
                        render={({ field }) => (
                          <FormItem>
                            <RequiredLabel>
                              {t('cmsPages.form.ogDescription')}
                            </RequiredLabel>
                            <FormControl>
                              <Textarea
                                rows={3}
                                {...field}
                                value={field.value || ''}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name={`translations.${currentTranslationIndex}.ogImage`}
                        render={({ field }) => (
                          <FormItem>
                            <FormControl>
                              <ImagePickerInput
                                {...field}
                                label={t('cmsPages.form.ogImage')}
                                value={field.value || ''}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </TabsContent>
                  </Tabs>
                </CardContent>
              </Card>
            </div>
          </div>

          <FormActions footer>
            <Button
              variant='outline'
              type='button'
              onClick={() => navigate('/cms-pages')}
              disabled={isSubmitting}
            >
              {t('buttons.cancel')}
            </Button>
            <Button type='submit' disabled={isSubmitting}>
              {isSubmitting ? (
                <Loader2Icon
                  className='mr-2 size-4 animate-spin'
                  aria-hidden='true'
                />
              ) : (
                <SaveIcon className='mr-2 size-4' aria-hidden='true' />
              )}
              {t('buttons.save')}
            </Button>
          </FormActions>
        </PageShell>
      </form>
    </Form>
  )
}

function RequiredLabel({
  children,
  required,
}: {
  children: ReactNode
  required?: boolean
}) {
  return (
    <FormLabel>
      {children}
      {required && <span className='text-destructive ms-1'>*</span>}
    </FormLabel>
  )
}
