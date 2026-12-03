import type { Ref } from 'react'
import {
  CheckCircle2,
  ChevronRight,
  FileIcon,
  Folder,
  Loader2,
  Upload,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { FilePreviewThumbnail } from '../file-preview/file-preview-thumbnail'
import { formatBytes } from '../file-types'
import type { PickerUpload } from '../use-file-picker-uploads'

export function FilePickerUploadPanel({
  uploads,
  isUploading,
  folderLabel,
  acceptedLabel,
  onChooseFolder,
  onBrowse,
  onRetry,
  folderButtonRef,
}: {
  uploads: PickerUpload[]
  isUploading: boolean
  folderLabel: string
  acceptedLabel?: string
  onChooseFolder: () => void
  onBrowse: () => void
  onRetry: (entry: PickerUpload) => void
  folderButtonRef?: Ref<HTMLButtonElement>
}) {
  const { t } = useTranslation()
  return (
    <div className='mx-auto w-full max-w-2xl space-y-6 p-4 sm:p-6'>
      <div className='flex min-w-0 items-center gap-3'>
        <span className='shrink-0 text-sm'>{t('files.picker.uploadTo')}</span>
        <Button
          ref={folderButtonRef}
          type='button'
          variant='outline'
          className='min-h-11 min-w-0 flex-1 justify-start'
          onClick={onChooseFolder}
          disabled={isUploading}
        >
          <Folder className='size-4 shrink-0' aria-hidden='true' />
          <span className='min-w-0 flex-1 truncate text-left'>
            {folderLabel}
          </span>
          <ChevronRight className='size-4 shrink-0' aria-hidden='true' />
        </Button>
      </div>
      <div className='space-y-2'>
        <Button
          type='button'
          variant='outline'
          className='min-h-12 w-full'
          disabled={isUploading}
          onClick={onBrowse}
        >
          {isUploading ? (
            <Loader2 className='size-4 animate-spin' aria-hidden='true' />
          ) : (
            <Upload className='size-4' aria-hidden='true' />
          )}
          {t('files.picker.chooseFromDevice')}
        </Button>
        <p className='text-muted-foreground text-xs sm:text-sm'>
          {acceptedLabel
            ? t('files.picker.acceptedTypes', { types: acceptedLabel })
            : t('files.picker.deviceHint')}
        </p>
      </div>
      {uploads.length > 0 && (
        <section aria-label={t('files.picker.recentUploads')}>
          <h3 className='mb-3 text-sm font-semibold'>
            {t('files.picker.recentUploads')}
          </h3>
          <ul className='divide-y'>
            {uploads.map((entry) => (
              <li key={entry.id} className='flex items-center gap-3 py-4'>
                <div className='bg-muted text-muted-foreground flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg'>
                  {entry.uploaded ? (
                    <FilePreviewThumbnail
                      file={entry.uploaded}
                      className='object-contain'
                      hoverToPlay={false}
                    />
                  ) : (
                    <FileIcon className='size-6' aria-hidden='true' />
                  )}
                </div>
                <div className='min-w-0 flex-1 space-y-1'>
                  <p
                    className='truncate text-sm font-medium'
                    title={entry.file.name}
                  >
                    {entry.file.name}
                  </p>
                  <p className='text-muted-foreground text-xs tabular-nums'>
                    {formatBytes(entry.file.size)}
                  </p>
                  {entry.status === 'uploading' && (
                    <Progress
                      value={entry.progress}
                      aria-label={t('files.picker.uploadProgress', {
                        name: entry.file.name,
                      })}
                    />
                  )}
                  {entry.status === 'failed' && (
                    <p
                      className='text-destructive text-xs'
                      role='alert'
                      title={entry.error}
                    >
                      {t('files.upload.failed')}
                    </p>
                  )}
                  {entry.status === 'queued' && (
                    <p className='text-muted-foreground text-xs'>
                      {t('files.picker.queued')}
                    </p>
                  )}
                </div>
                {entry.status === 'completed' && (
                  <span className='text-muted-foreground inline-flex shrink-0 items-center gap-1.5 text-xs'>
                    <CheckCircle2
                      className='text-primary size-4'
                      aria-hidden='true'
                    />
                    <span className='hidden min-[400px]:inline'>
                      {t('files.picker.uploadSuccess')}
                    </span>
                  </span>
                )}
                {entry.status === 'uploading' && (
                  <span
                    className='text-muted-foreground shrink-0 text-xs tabular-nums'
                    aria-live='off'
                  >
                    {entry.progress}%
                  </span>
                )}
                {entry.status === 'failed' && (
                  <Button
                    type='button'
                    variant='outline'
                    className='min-h-11 shrink-0 px-3'
                    disabled={isUploading}
                    onClick={() => onRetry(entry)}
                  >
                    {t('files.picker.retry')}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
