import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'
import { FilePreviewThumbnail } from '../file-preview/file-preview-thumbnail'
import { formatBytes } from '../file-types'
import type { FileSchema } from '../schema'

export function FilePickerGallery({
  files,
  selectedFiles,
  viewMode,
  onToggle,
}: {
  files: FileSchema[]
  selectedFiles: FileSchema[]
  viewMode: 'grid' | 'list'
  onToggle: (file: FileSchema) => void
}) {
  const selectedIds = new Set(selectedFiles.map((file) => file.public_id))
  return (
    <div
      className={cn(
        viewMode === 'grid'
          ? 'grid grid-cols-2 gap-x-3 gap-y-5 p-4 sm:grid-cols-3 lg:grid-cols-4'
          : 'divide-y px-4'
      )}
    >
      {files.map((file) => {
        const selected = selectedIds.has(file.public_id)
        return (
          <button
            key={file.public_id}
            type='button'
            aria-pressed={selected}
            title={file.original_name}
            onClick={() => onToggle(file)}
            className={cn(
              'group focus-visible:ring-ring min-w-0 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
              viewMode === 'list' && 'flex min-h-20 items-center gap-3 py-3'
            )}
          >
            <div
              className={cn(
                'bg-muted relative overflow-hidden rounded-lg border-2',
                selected ? 'border-primary' : 'border-transparent',
                viewMode === 'grid' ? 'aspect-4/3 w-full' : 'size-14 shrink-0'
              )}
            >
              <FilePreviewThumbnail
                file={file}
                className='object-contain'
                transformations='w_360,h_270,c_fit,q_75'
                hoverToPlay={false}
              />
              <span
                className={cn(
                  'absolute top-2 right-2 flex size-6 items-center justify-center rounded-full border',
                  selected
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-background/90 border-foreground/30'
                )}
              >
                {selected && <Check className='size-4' aria-hidden='true' />}
              </span>
            </div>
            <div
              className={cn(
                'min-w-0',
                viewMode === 'grid' ? 'mt-2 space-y-0.5' : 'flex-1 space-y-1'
              )}
            >
              <p className='truncate text-sm font-medium'>
                {file.original_name}
              </p>
              <p className='text-muted-foreground truncate text-xs tabular-nums'>
                {formatBytes(file.size)}
                {viewMode === 'list' && file.folder ? ` · ${file.folder}` : ''}
              </p>
            </div>
          </button>
        )
      })}
    </div>
  )
}
