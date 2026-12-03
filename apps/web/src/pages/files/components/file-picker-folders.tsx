import { useEffect, useId, useRef, useState } from 'react'
import { Check, Folder, Loader2, Plus, Search } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { isValidFolderName, type FolderSchema } from '../schema'

export function FilePickerFolders({
  folders,
  activeFolder,
  allFilesCount,
  onSelect,
  onCreateFolder,
  className,
  purpose = 'browse',
  creationLayout = 'inline',
}: {
  folders: FolderSchema[]
  activeFolder: string | null
  allFilesCount: number
  onSelect: (folder: string | null) => void
  onCreateFolder: (folder: string) => Promise<void>
  className?: string
  purpose?: 'browse' | 'upload'
  creationLayout?: 'inline' | 'popover'
}) {
  const { t } = useTranslation()
  const [search, setSearch] = useState('')
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [createError, setCreateError] = useState('')
  const formId = useId()
  const nameInputRef = useRef<HTMLInputElement>(null)
  const validName = isValidFolderName(name.trim())
  const visibleFolders = folders.filter((folder) =>
    folder.folder
      .toLocaleLowerCase()
      .includes(search.trim().toLocaleLowerCase())
  )

  useEffect(() => {
    if (creationLayout !== 'popover') return
    const query = window.matchMedia('(min-width: 1024px)')
    const onChange = () => {
      if (!query.matches) setCreating(false)
    }
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [creationLayout])

  const createFolder = async () => {
    if (!name.trim() || !validName || submitting) return
    setSubmitting(true)
    setCreateError('')
    try {
      await onCreateFolder(name.trim())
      setCreating(false)
      setName('')
    } catch (error) {
      setCreateError(
        error instanceof Error ? error.message : t('files.folders.actionFailed')
      )
    } finally {
      setSubmitting(false)
    }
  }

  const createForm = (
    <div className='space-y-4'>
      <div className='space-y-1'>
        <h4 className='text-base font-semibold'>
          {t('files.picker.newFolder')}
        </h4>
        <p className='text-muted-foreground text-sm'>
          {t('files.picker.createInside')}
          <span className='text-foreground mt-1 block break-all'>
            {activeFolder ?? t('files.folders.root')}
          </span>
        </p>
      </div>
      <div className='space-y-2'>
        <label className='text-sm font-medium' htmlFor={`${formId}-name`}>
          {t('files.picker.folderName')}
        </label>
        <Input
          ref={nameInputRef}
          id={`${formId}-name`}
          value={name}
          onChange={(event) => {
            setName(event.target.value)
            setCreateError('')
          }}
          placeholder={t('files.folders.namePlaceholder')}
          aria-invalid={Boolean(name && !validName) || Boolean(createError)}
          aria-describedby={`${formId}-error`}
          className='h-11 text-base'
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              event.stopPropagation()
              void createFolder()
            }
            if (event.key === 'Escape') {
              event.preventDefault()
              event.stopPropagation()
              setCreating(false)
            }
          }}
        />
        <p
          id={`${formId}-error`}
          className='text-destructive text-xs'
          role='status'
        >
          {name && !validName ? t('files.folders.invalidName') : createError}
        </p>
      </div>
      <div className='flex justify-end gap-2'>
        <Button
          type='button'
          variant='outline'
          className='min-h-11'
          onClick={() => setCreating(false)}
        >
          {t('buttons.cancel')}
        </Button>
        <Button
          type='button'
          className='min-h-11'
          disabled={!name.trim() || !validName || submitting}
          onClick={() => void createFolder()}
        >
          {submitting && (
            <Loader2 className='size-4 animate-spin' aria-hidden='true' />
          )}
          {t('files.folders.createTitle')}
        </Button>
      </div>
    </div>
  )

  const createButton = (
    <Button
      type='button'
      variant='ghost'
      size='icon'
      className='size-11'
      aria-label={t('files.picker.newFolder')}
      aria-expanded={creating}
      onClick={
        creationLayout === 'inline'
          ? () => setCreating((current) => !current)
          : undefined
      }
    >
      <Plus aria-hidden='true' />
    </Button>
  )

  return (
    <div className={cn('flex min-h-0 flex-col', className)}>
      <div className='flex shrink-0 items-center justify-between gap-2 px-4 pt-3'>
        <h3 className='text-sm font-semibold'>{t('files.folders.title')}</h3>
        {creationLayout === 'popover' ? (
          <Popover open={creating} onOpenChange={setCreating}>
            <PopoverTrigger asChild>{createButton}</PopoverTrigger>
            <PopoverContent
              side='right'
              align='start'
              sideOffset={12}
              collisionPadding={16}
              className='w-[360px] max-w-[calc(100vw-2rem)] rounded-lg p-5'
              aria-label={t('files.picker.newFolder')}
              onOpenAutoFocus={(event) => {
                event.preventDefault()
                nameInputRef.current?.focus()
              }}
              onEscapeKeyDown={(event) => {
                event.preventDefault()
                event.stopPropagation()
                setCreating(false)
              }}
            >
              {createForm}
            </PopoverContent>
          </Popover>
        ) : (
          createButton
        )}
      </div>
      <div className='relative mx-4 mt-2 mb-3 shrink-0'>
        <Search
          className='text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2'
          aria-hidden='true'
        />
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t('files.folders.searchPlaceholder')}
          aria-label={t('files.folders.searchPlaceholder')}
          className='h-11 pl-9 text-base lg:text-sm'
        />
      </div>
      {creating && creationLayout === 'inline' && (
        <div className='mx-4 mb-3 rounded-lg border p-4'>{createForm}</div>
      )}
      <div className='min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-4'>
        <Button
          type='button'
          variant={activeFolder === null ? 'secondary' : 'ghost'}
          className='mb-1 h-auto min-h-12 w-full justify-start gap-3 px-3'
          onClick={() => onSelect(null)}
          aria-pressed={activeFolder === null}
        >
          <Folder className='size-5 shrink-0' aria-hidden='true' />
          <span className='min-w-0 flex-1 truncate text-left'>
            {t(
              purpose === 'upload' ? 'files.folders.root' : 'files.folders.all'
            )}
          </span>
          {purpose === 'browse' && (
            <span className='text-muted-foreground text-xs tabular-nums'>
              {allFilesCount}
            </span>
          )}
          {activeFolder === null && (
            <Check
              className='text-primary size-4 shrink-0'
              aria-hidden='true'
            />
          )}
        </Button>
        {visibleFolders.map((folder) => (
          <Button
            key={folder.folder}
            type='button'
            variant={activeFolder === folder.folder ? 'secondary' : 'ghost'}
            className='mb-1 h-auto min-h-12 w-full justify-start gap-3 px-3 py-2'
            title={folder.folder}
            aria-pressed={activeFolder === folder.folder}
            onClick={() => onSelect(folder.folder)}
          >
            <Folder className='size-5 shrink-0' aria-hidden='true' />
            <span className='min-w-0 flex-1 text-left'>
              <span className='block truncate'>
                {folder.name || folder.folder.split('/').pop()}
              </span>
              {folder.folder.includes('/') && (
                <span className='text-muted-foreground block truncate text-xs font-normal'>
                  {folder.folder}
                </span>
              )}
            </span>
            <span className='text-muted-foreground text-xs tabular-nums'>
              {folder.count}
            </span>
            {activeFolder === folder.folder && (
              <Check
                className='text-primary size-4 shrink-0'
                aria-hidden='true'
              />
            )}
          </Button>
        ))}
        {visibleFolders.length === 0 && (
          <p className='text-muted-foreground px-3 py-6 text-sm'>
            {t('files.folders.empty')}
          </p>
        )}
      </div>
    </div>
  )
}
