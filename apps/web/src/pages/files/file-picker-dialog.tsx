import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { RestQueryBuilder } from '@repo/query-builder'
import {
  ArrowLeft,
  ChevronDown,
  Folder,
  LayoutGrid,
  List,
  Loader2,
  SearchIcon,
  UploadCloud,
  X,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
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
import { FilePickerFolders } from './components/file-picker-folders'
import { FilePickerGallery } from './components/file-picker-gallery'
import { FilePickerUploadPanel } from './components/file-picker-upload-panel'
import { FilePreviewThumbnail } from './file-preview/file-preview-thumbnail'
import {
  apiCreateFolder,
  fileQueryKeys,
  useDataFileFolders,
  useDataFileOverview,
  useInfiniteDataFileOverview,
} from './queries'
import type { FileSchema } from './schema'
import { useFilePickerUploads } from './use-file-picker-uploads'

export type AcceptSpec = {
  acceptString: string
  label: string
  primaryResourceType?: 'image' | 'video' | 'audio' | 'document'
  isMatch: (file: { mime?: string | null; original_name?: string }) => boolean
}

export function parseAcceptSpec(accept?: string | string[]): AcceptSpec | null {
  if (!accept) return null

  const items = (Array.isArray(accept) ? accept : accept.split(','))
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)

  if (items.length === 0) return null

  const acceptString = items.join(',')

  const isAllImages = items.every(
    (item) =>
      item === 'image/*' ||
      item.startsWith('image/') ||
      ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg', '.avif', '.ico'].some(
        (ext) => item.endsWith(ext)
      )
  )
  const isAllVideos = items.every(
    (item) =>
      item === 'video/*' ||
      item.startsWith('video/') ||
      ['.mp4', '.webm', '.ogg', '.mov', '.mkv'].some((ext) =>
        item.endsWith(ext)
      )
  )
  const isAllAudio = items.every(
    (item) =>
      item === 'audio/*' ||
      item.startsWith('audio/') ||
      ['.mp3', '.wav', '.ogg', '.m4a', '.flac'].some((ext) =>
        item.endsWith(ext)
      )
  )
  const isAllDocs = items.every(
    (item) =>
      item === 'application/pdf' ||
      [
        '.pdf',
        '.doc',
        '.docx',
        '.xls',
        '.xlsx',
        '.ppt',
        '.pptx',
        '.txt',
        '.csv',
      ].some((ext) => item.endsWith(ext))
  )

  const isOnlySvg = items.every(
    (item) => item === '.svg' || item === 'image/svg+xml'
  )

  const resolvePrimaryCategory = (): {
    primaryResourceType?: 'image' | 'video' | 'audio' | 'document'
    label: string
  } => {
    if (isOnlySvg) return { primaryResourceType: 'image', label: 'SVG' }
    if (isAllImages) return { primaryResourceType: 'image', label: 'Images' }
    if (isAllVideos) return { primaryResourceType: 'video', label: 'Videos' }
    if (isAllAudio) return { primaryResourceType: 'audio', label: 'Audio' }
    if (isAllDocs)
      return { primaryResourceType: 'document', label: 'Documents' }
    return { label: acceptString }
  }

  const { primaryResourceType, label } = resolvePrimaryCategory()

  const isMatch = (file: { mime?: string | null; original_name?: string }) => {
    const fileMime = (file.mime ?? '').toLowerCase()
    const fileName = (file.original_name ?? '').toLowerCase()

    return items.some((pattern) => {
      if (pattern.endsWith('/*')) {
        const prefix = pattern.slice(0, -2)
        return fileMime.startsWith(`${prefix}/`)
      }
      if (pattern.startsWith('.')) {
        return fileName.endsWith(pattern)
      }
      if (pattern.includes('/')) {
        return fileMime === pattern
      }
      return fileName.endsWith(`.${pattern}`)
    })
  }

  return {
    acceptString,
    label,
    primaryResourceType,
    isMatch,
  }
}

type FilePickerBaseProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title?: string
  description?: string
  resourceType?: string
  accept?: string | string[]
  multiple?: boolean
}

export type FilePickerDialogProps =
  | (FilePickerBaseProps & {
      mode: 'file'
      multiple?: false
      value?: FileSchema | null
      onValueChange: (value: FileSchema | null) => void
    })
  | (FilePickerBaseProps & {
      mode: 'file'
      multiple: true
      value?: FileSchema[]
      onValueChange: (value: FileSchema[]) => void
    })
  | (FilePickerBaseProps & {
      mode: 'url'
      multiple?: false
      value?: string | null
      onValueChange: (value: string | null, file?: FileSchema) => void
    })
  | (FilePickerBaseProps & {
      mode: 'url'
      multiple: true
      value?: string[]
      onValueChange: (value: string[], files: FileSchema[]) => void
    })

type PickerTab = 'library' | 'upload'
type FolderPurpose = 'browse' | 'upload'

export function FilePickerDialog(props: FilePickerDialogProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const multiple = props.multiple === true
  const [activeTab, setActiveTab] = useState<PickerTab>('library')
  const [folderPurpose, setFolderPurpose] = useState<FolderPurpose | null>(null)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [activeFolder, setActiveFolder] = useState<string | null>(null)
  const [targetUploadFolder, setTargetUploadFolder] = useState<string | null>(
    null
  )
  const [selectedFiles, setSelectedFiles] = useState<FileSchema[]>([])
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [resourceFilter, setResourceFilter] = useState('all')
  const [sort, setSort] = useState('newest')
  const [isDragging, setIsDragging] = useState(false)
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const folderButtonRef = useRef<HTMLButtonElement>(null)
  const backButtonRef = useRef<HTMLButtonElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const dragCounterRef = useRef(0)
  const wasOpenRef = useRef(false)
  const pendingUrlsRef = useRef(new Set<string>())

  const acceptSpec = useMemo(
    () => parseAcceptSpec(props.accept),
    [props.accept]
  )
  const lockedResourceType =
    props.resourceType ?? acceptSpec?.primaryResourceType
  const effectiveResourceType =
    lockedResourceType ??
    (resourceFilter === 'all' ? undefined : resourceFilter)
  const acceptLabel =
    acceptSpec?.label === 'SVG'
      ? 'SVG'
      : acceptSpec?.primaryResourceType
        ? t(
            `files.categories.${acceptSpec.primaryResourceType === 'image' ? 'images' : acceptSpec.primaryResourceType === 'video' ? 'videos' : acceptSpec.primaryResourceType === 'document' ? 'documents' : 'audio'}`
          )
        : acceptSpec?.label

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput), 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  useEffect(() => {
    if (props.open && !wasOpenRef.current) {
      setSelectedFiles(
        props.mode === 'file' && props.value
          ? Array.isArray(props.value)
            ? props.value
            : [props.value]
          : []
      )
      pendingUrlsRef.current = new Set(
        props.mode === 'url' && props.value
          ? Array.isArray(props.value)
            ? props.value
            : [props.value]
          : []
      )
      setFolderPurpose(null)
      setActiveTab('library')
    }
    if (!props.open) {
      dragCounterRef.current = 0
      setIsDragging(false)
    }
    wasOpenRef.current = props.open
  }, [props.open, props.mode, props.value])

  const buildParams = useCallback(
    (includeFolder: boolean) => {
      const builder = new RestQueryBuilder()
        .limit(includeFolder ? 32 : 1)
        .search(search)
      builder.sortBy(
        sort === 'name' ? 'original_name' : 'createdAt',
        sort === 'newest' ? 'desc' : 'asc'
      )
      if (effectiveResourceType === 'audio') builder.filter('mime', 'audio/')
      else if (effectiveResourceType)
        builder.filter(
          'resource_type',
          effectiveResourceType === 'document' ? 'raw' : effectiveResourceType
        )
      if (includeFolder && activeFolder) builder.filter('folder', activeFolder)
      return builder.build()
    },
    [activeFolder, effectiveResourceType, search, sort]
  )
  const params = useMemo(() => buildParams(true), [buildParams])
  const allFilesParams = useMemo(() => buildParams(false), [buildParams])
  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetching,
    isFetchingNextPage,
    isError,
    refetch,
  } = useInfiniteDataFileOverview(params, { enabled: props.open })
  const {
    data: folders = [],
    isError: foldersError,
    refetch: refetchFolders,
  } = useDataFileFolders()
  const { data: allFilesData } = useDataFileOverview(allFilesParams, {
    enabled: props.open,
  })
  const files = useMemo(() => {
    const items = data?.pages.flatMap((page) => page.data) ?? []
    const unique = Array.from(
      new Map(items.map((file) => [file.public_id, file])).values()
    )
    return acceptSpec
      ? unique.filter((file) => acceptSpec.isMatch(file))
      : unique
  }, [data, acceptSpec])
  const visibleTotal = data?.pages[0]?.meta.totalItems ?? 0
  const allFilesCount = allFilesData?.meta.totalItems ?? 0

  useEffect(() => {
    if (!props.open || pendingUrlsRef.current.size === 0) return
    const matched = files.filter((file) => pendingUrlsRef.current.has(file.url))
    if (matched.length === 0) return
    matched.forEach((file) => pendingUrlsRef.current.delete(file.url))
    setSelectedFiles((current) => {
      const additions = matched.filter(
        (file) => !current.some((item) => item.public_id === file.public_id)
      )
      return multiple
        ? [...current, ...additions]
        : current.length > 0
          ? current
          : additions.slice(0, 1)
    })
  }, [props.open, files, multiple])

  const onUploaded = useCallback(
    (file: FileSchema) => {
      setSelectedFiles((current) =>
        multiple
          ? [
              ...current.filter((item) => item.public_id !== file.public_id),
              file,
            ]
          : [file]
      )
    },
    [multiple]
  )
  const { uploads, isUploading, uploadFiles, retryUpload, cancelUploads } =
    useFilePickerUploads({ open: props.open, onUploaded })

  const handleOpenChange = (open: boolean) => {
    if (!open) cancelUploads()
    props.onOpenChange(open)
  }
  const handleFolderSelect = (folder: string | null) => {
    setActiveFolder(folder)
    setTargetUploadFolder(folder)
    setSearchInput('')
    setSearch('')
  }
  const closeFolderPicker = () => {
    setFolderPurpose(null)
    requestAnimationFrame(() => folderButtonRef.current?.focus())
  }
  const selectFolder = (folder: string | null) => {
    if (folderPurpose === 'upload') setTargetUploadFolder(folder)
    else handleFolderSelect(folder)
    closeFolderPicker()
  }
  const openFolderPicker = (purpose: FolderPurpose) => {
    setFolderPurpose(purpose)
    requestAnimationFrame(() => backButtonRef.current?.focus())
  }
  const handleCreateFolder = async (name: string) => {
    const parent =
      folderPurpose === 'upload' ? targetUploadFolder : activeFolder
    const folder = parent && !name.includes('/') ? `${parent}/${name}` : name
    await apiCreateFolder({ folder })
    void queryClient.invalidateQueries({ queryKey: fileQueryKeys.folders })
    toast.success(t('files.folders.createSuccess'))
    if (folderPurpose) selectFolder(folder)
    else handleFolderSelect(folder)
  }
  const toggleFile = (file: FileSchema) => {
    pendingUrlsRef.current.delete(file.url)
    setSelectedFiles((current) => {
      if (current.some((item) => item.public_id === file.public_id))
        return current.filter((item) => item.public_id !== file.public_id)
      return multiple ? [...current, file] : [file]
    })
  }

  const startUpload = (incoming: File[]) => {
    if (isUploading || incoming.length === 0) return
    const filesToUpload = multiple ? incoming : incoming.slice(0, 1)
    if (
      acceptSpec &&
      filesToUpload.some(
        (file) =>
          !acceptSpec.isMatch({ mime: file.type, original_name: file.name })
      )
    ) {
      toast.error(t('files.picker.invalidType', { types: acceptLabel }))
      return
    }
    setFolderPurpose(null)
    setActiveTab('upload')
    uploadFiles(filesToUpload, targetUploadFolder)
  }
  const handleConfirm = () => {
    if (selectedFiles.length === 0 || isUploading) return
    if (props.mode === 'url' && props.multiple === true)
      props.onValueChange(
        selectedFiles.map((file) => file.url),
        selectedFiles
      )
    else if (props.mode === 'url')
      props.onValueChange(selectedFiles[0]?.url ?? null, selectedFiles[0])
    else if (props.multiple === true) props.onValueChange(selectedFiles)
    else props.onValueChange(selectedFiles[0] ?? null)
    handleOpenChange(false)
  }

  const checkAndFetchMore = useCallback(() => {
    const el = scrollContainerRef.current
    if (
      !props.open ||
      activeTab !== 'library' ||
      folderPurpose ||
      !el ||
      !hasNextPage ||
      isFetching ||
      isError
    )
      return
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 260)
      void fetchNextPage()
  }, [
    props.open,
    activeTab,
    folderPurpose,
    hasNextPage,
    isFetching,
    isError,
    fetchNextPage,
  ])
  useEffect(() => {
    const frame = requestAnimationFrame(checkAndFetchMore)
    return () => cancelAnimationFrame(frame)
  }, [viewMode, files.length, checkAndFetchMore])
  useEffect(() => {
    scrollContainerRef.current?.scrollTo({ top: 0 })
  }, [activeFolder, search, effectiveResourceType, sort])

  const handleDrag = (
    event: React.DragEvent,
    action: 'enter' | 'leave' | 'over' | 'drop'
  ) => {
    event.preventDefault()
    event.stopPropagation()
    if (action === 'enter') {
      dragCounterRef.current += 1
      if (event.dataTransfer.types.includes('Files')) setIsDragging(true)
    } else if (action === 'leave') {
      dragCounterRef.current = Math.max(0, dragCounterRef.current - 1)
      if (dragCounterRef.current === 0) setIsDragging(false)
    } else if (action === 'drop') {
      dragCounterRef.current = 0
      setIsDragging(false)
      startUpload(Array.from(event.dataTransfer.files))
    }
  }

  const folderLabel = activeFolder ?? t('files.picker.allFolders')
  const uploadFolderLabel = targetUploadFolder ?? t('files.folders.root')
  const folderList = (
    className?: string,
    creationLayout: 'inline' | 'popover' = 'inline'
  ) => (
    <FilePickerFolders
      folders={folders}
      activeFolder={
        folderPurpose === 'upload' ? targetUploadFolder : activeFolder
      }
      allFilesCount={allFilesCount}
      onSelect={folderPurpose ? selectFolder : handleFolderSelect}
      onCreateFolder={handleCreateFolder}
      className={className}
      creationLayout={creationLayout}
      purpose={folderPurpose ?? 'browse'}
    />
  )

  return (
    <Dialog open={props.open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        className='top-0 left-0 flex h-dvh max-h-dvh w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none border-0 p-0 sm:top-1/2 sm:left-1/2 sm:h-[min(92dvh,900px)] sm:w-[calc(100vw-2rem)] sm:max-w-6xl sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl sm:border sm:p-0'
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          closeButtonRef.current?.focus()
        }}
        onEscapeKeyDown={(event) => {
          if (folderPurpose) {
            event.preventDefault()
            closeFolderPicker()
          }
        }}
        onDragEnter={(event) => handleDrag(event, 'enter')}
        onDragLeave={(event) => handleDrag(event, 'leave')}
        onDragOver={(event) => handleDrag(event, 'over')}
        onDrop={(event) => handleDrag(event, 'drop')}
      >
        <input
          ref={fileInputRef}
          type='file'
          accept={acceptSpec?.acceptString}
          multiple={multiple}
          className='hidden'
          onChange={(event) => {
            startUpload(Array.from(event.target.files ?? []))
            event.target.value = ''
          }}
        />
        {isDragging && (
          <div className='bg-background/95 pointer-events-none absolute inset-0 z-50 flex flex-col items-center justify-center gap-3 p-6 text-center'>
            <UploadCloud className='text-primary size-10' aria-hidden='true' />
            <p className='text-lg font-semibold'>
              {t('files.picker.dropzoneTitle')}
            </p>
            <p className='text-muted-foreground text-sm'>
              {t('files.picker.dropzoneSubtitle', {
                folder: uploadFolderLabel,
              })}
            </p>
          </div>
        )}
        <div className='flex shrink-0 items-start gap-2 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2 sm:px-6 sm:pt-5 sm:pb-3'>
          {folderPurpose && (
            <Button
              ref={backButtonRef}
              type='button'
              variant='ghost'
              size='icon'
              className='size-11 shrink-0'
              onClick={closeFolderPicker}
              aria-label={t('buttons.back')}
            >
              <ArrowLeft aria-hidden='true' />
            </Button>
          )}
          <DialogHeader className='min-w-0 flex-1 justify-center self-center pr-0'>
            <DialogTitle className='flex min-w-0 flex-wrap items-center gap-2 text-base leading-normal sm:text-lg'>
              {folderPurpose
                ? t('files.folders.title')
                : (props.title ?? t('files.picker.title'))}
            </DialogTitle>
            <DialogDescription
              className={cn(
                'text-sm',
                folderPurpose ? 'sr-only' : 'hidden sm:block'
              )}
            >
              {props.description ?? t('files.picker.description')}
            </DialogDescription>
          </DialogHeader>
          <Button
            ref={closeButtonRef}
            type='button'
            variant='ghost'
            size='icon'
            className='size-11 shrink-0'
            aria-label={t('buttons.close')}
            onClick={() => handleOpenChange(false)}
          >
            <X aria-hidden='true' />
          </Button>
        </div>

        {folderPurpose ? (
          <div className='flex min-h-0 flex-1 flex-col border-t'>
            {foldersError && (
              <div className='p-4 text-sm' role='alert'>
                {t('files.picker.folderLoadError')}{' '}
                <Button
                  type='button'
                  variant='outline'
                  className='min-h-11'
                  onClick={() => void refetchFolders()}
                >
                  {t('files.picker.retry')}
                </Button>
              </div>
            )}
            {folderList('flex-1')}
          </div>
        ) : (
          <>
            <Tabs
              value={activeTab}
              onValueChange={(value) => setActiveTab(value as PickerTab)}
              className='min-h-0 flex-1 gap-0'
            >
              <TabsList className='h-12 w-full shrink-0 justify-start gap-4 rounded-none border-b bg-transparent px-4 py-0 sm:px-6'>
                {(['library', 'upload'] as const).map((tab) => (
                  <TabsTrigger
                    key={tab}
                    value={tab}
                    className='data-[state=active]:text-primary data-[state=active]:border-b-primary h-12 flex-none rounded-none border-0 border-b-2 border-transparent bg-transparent px-3 shadow-none data-[state=active]:bg-transparent data-[state=active]:shadow-none dark:data-[state=active]:bg-transparent'
                  >
                    {t(
                      tab === 'library'
                        ? 'files.picker.library'
                        : 'files.picker.upload'
                    )}
                  </TabsTrigger>
                ))}
              </TabsList>
              <TabsContent
                value='library'
                className='m-0 flex min-h-0 flex-1 data-[state=inactive]:hidden'
              >
                <aside className='bg-muted/20 hidden w-52 shrink-0 flex-col border-r lg:flex'>
                  {foldersError && (
                    <Button
                      type='button'
                      variant='ghost'
                      className='m-3 min-h-11 whitespace-normal'
                      onClick={() => void refetchFolders()}
                    >
                      {t('files.picker.retryFolders')}
                    </Button>
                  )}
                  {folderList('flex-1', 'popover')}
                </aside>
                <div className='flex min-h-0 min-w-0 flex-1 flex-col'>
                  <div className='shrink-0 space-y-2 border-b px-4 pt-3 pb-2 sm:px-5'>
                    <div className='flex flex-wrap items-center gap-2'>
                      <div className='relative w-full lg:w-auto lg:min-w-0 lg:flex-1'>
                        <SearchIcon
                          className='text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2'
                          aria-hidden='true'
                        />
                        <Input
                          value={searchInput}
                          onChange={(event) =>
                            setSearchInput(event.target.value)
                          }
                          placeholder={t('files.picker.search')}
                          aria-label={t('files.picker.search')}
                          className='h-11 pr-11 pl-9 text-base lg:text-sm'
                        />
                        {searchInput && (
                          <Button
                            type='button'
                            variant='ghost'
                            size='icon'
                            className='absolute top-0 right-0 size-11'
                            onClick={() => {
                              setSearchInput('')
                              setSearch('')
                            }}
                            aria-label={t('dataTable.filter.clear')}
                          >
                            <X aria-hidden='true' />
                          </Button>
                        )}
                      </div>
                      <Button
                        ref={folderButtonRef}
                        type='button'
                        variant='outline'
                        className='h-11 min-w-0 flex-1 justify-start px-3 lg:hidden'
                        onClick={() => openFolderPicker('browse')}
                      >
                        <Folder
                          className='size-4 shrink-0'
                          aria-hidden='true'
                        />
                        <span className='min-w-0 flex-1 truncate text-left'>
                          {folderLabel}
                        </span>
                        <ChevronDown
                          className='size-4 shrink-0'
                          aria-hidden='true'
                        />
                      </Button>
                      {lockedResourceType ? (
                        <Badge
                          variant='secondary'
                          className='h-11 rounded-md px-3'
                        >
                          {acceptLabel ??
                            t(
                              `files.categories.${lockedResourceType === 'image' ? 'images' : lockedResourceType === 'video' ? 'videos' : lockedResourceType === 'audio' ? 'audio' : 'documents'}`
                            )}
                        </Badge>
                      ) : (
                        <Select
                          value={resourceFilter}
                          onValueChange={setResourceFilter}
                        >
                          <SelectTrigger
                            className='h-11 w-28 min-w-0'
                            aria-label={t('files.picker.fileType')}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value='all'>
                              {t('files.picker.anyType')}
                            </SelectItem>
                            {(
                              ['image', 'video', 'audio', 'document'] as const
                            ).map((type) => (
                              <SelectItem key={type} value={type}>
                                {t(
                                  `files.categories.${type === 'image' ? 'images' : type === 'video' ? 'videos' : type === 'document' ? 'documents' : 'audio'}`
                                )}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                      <div
                        className='hidden shrink-0 min-[480px]:flex'
                        role='group'
                        aria-label={t('files.picker.displayMode')}
                      >
                        <Button
                          type='button'
                          variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
                          size='icon'
                          className='size-11'
                          onClick={() => setViewMode('grid')}
                          aria-label={t('files.view.grid')}
                          aria-pressed={viewMode === 'grid'}
                        >
                          <LayoutGrid aria-hidden='true' />
                        </Button>
                        <Button
                          type='button'
                          variant={viewMode === 'list' ? 'secondary' : 'ghost'}
                          size='icon'
                          className='size-11'
                          onClick={() => setViewMode('list')}
                          aria-label={t('files.view.table')}
                          aria-pressed={viewMode === 'list'}
                        >
                          <List aria-hidden='true' />
                        </Button>
                      </div>
                    </div>
                    <div className='flex min-h-10 min-w-0 items-center justify-between gap-2 text-xs'>
                      <span
                        className='text-muted-foreground hidden min-w-0 flex-1 truncate lg:block'
                        title={folderLabel}
                      >
                        {folderLabel}
                      </span>
                      <Select value={sort} onValueChange={setSort}>
                        <SelectTrigger
                          className='h-10 w-36 border-0 px-0 shadow-none'
                          aria-label={t('files.picker.sort')}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value='newest'>
                            {t('files.picker.newest')}
                          </SelectItem>
                          <SelectItem value='oldest'>
                            {t('files.picker.oldest')}
                          </SelectItem>
                          <SelectItem value='name'>
                            {t('files.picker.byName')}
                          </SelectItem>
                        </SelectContent>
                      </Select>
                      <Button
                        type='button'
                        variant='ghost'
                        size='icon'
                        className='size-11 min-[480px]:hidden'
                        aria-label={t(
                          viewMode === 'grid'
                            ? 'files.view.table'
                            : 'files.view.grid'
                        )}
                        onClick={() =>
                          setViewMode((current) =>
                            current === 'grid' ? 'list' : 'grid'
                          )
                        }
                      >
                        {viewMode === 'grid' ? (
                          <List aria-hidden='true' />
                        ) : (
                          <LayoutGrid aria-hidden='true' />
                        )}
                      </Button>
                      <span
                        className='text-muted-foreground shrink-0 tabular-nums'
                        aria-live='polite'
                      >
                        {t('files.picker.fileCount', { count: visibleTotal })}
                      </span>
                    </div>
                  </div>
                  <div
                    ref={scrollContainerRef}
                    onScroll={checkAndFetchMore}
                    className='min-h-0 flex-1 overflow-y-auto overscroll-contain'
                    aria-busy={isFetching}
                  >
                    {!data && isFetching ? (
                      <div
                        className='grid grid-cols-2 gap-4 p-4 sm:grid-cols-3 lg:grid-cols-4'
                        role='status'
                      >
                        <span className='sr-only'>{t('common.loading')}</span>
                        {Array.from({ length: 8 }, (_, index) => (
                          <Skeleton
                            key={index}
                            className='aspect-4/3 rounded-lg'
                          />
                        ))}
                      </div>
                    ) : isError && !data ? (
                      <div className='space-y-4 p-8 text-center' role='alert'>
                        <p className='text-muted-foreground text-sm'>
                          {t('files.picker.loadError')}
                        </p>
                        <Button
                          type='button'
                          variant='outline'
                          className='min-h-11'
                          onClick={() => void refetch()}
                        >
                          {t('files.picker.retry')}
                        </Button>
                      </div>
                    ) : (
                      <>
                        <FilePickerGallery
                          files={files}
                          selectedFiles={selectedFiles}
                          viewMode={viewMode}
                          onToggle={toggleFile}
                        />
                        {!isFetching && files.length === 0 && (
                          <div className='text-muted-foreground space-y-3 px-6 py-12 text-center'>
                            <Folder
                              className='mx-auto size-8'
                              aria-hidden='true'
                            />
                            <p className='text-sm'>{t('files.picker.empty')}</p>
                            <Button
                              type='button'
                              variant='outline'
                              className='min-h-11'
                              onClick={() => setActiveTab('upload')}
                            >
                              {t('files.picker.upload')}
                            </Button>
                          </div>
                        )}
                        {(files.length > 0 || hasNextPage) && (
                          <div className='text-muted-foreground flex flex-col items-center gap-3 px-4 py-5 text-center text-xs'>
                            {isFetchingNextPage ? (
                              <span
                                role='status'
                                className='inline-flex items-center gap-2'
                              >
                                <Loader2
                                  className='size-4 animate-spin'
                                  aria-hidden='true'
                                />
                                {t('files.picker.loadingMore')}
                              </span>
                            ) : hasNextPage ? (
                              <>
                                <span>
                                  {t('files.picker.loadMoreHint', {
                                    count: files.length,
                                    total: visibleTotal,
                                  })}
                                </span>
                                <Button
                                  type='button'
                                  variant='outline'
                                  className='min-h-11'
                                  onClick={() => void fetchNextPage()}
                                >
                                  {t('files.picker.loadMoreBtn')}
                                </Button>
                              </>
                            ) : (
                              <span>
                                {t('files.picker.loadedAll', {
                                  count: files.length,
                                })}
                              </span>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </TabsContent>
              <TabsContent
                value='upload'
                className='m-0 min-h-0 flex-1 overflow-y-auto overscroll-contain data-[state=inactive]:hidden'
              >
                <FilePickerUploadPanel
                  uploads={uploads}
                  isUploading={isUploading}
                  folderLabel={uploadFolderLabel}
                  acceptedLabel={acceptLabel}
                  onChooseFolder={() => openFolderPicker('upload')}
                  folderButtonRef={folderButtonRef}
                  onBrowse={() => fileInputRef.current?.click()}
                  onRetry={retryUpload}
                />
              </TabsContent>
            </Tabs>
            <DialogFooter className='bg-background shrink-0 flex-col gap-3 border-t px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:flex-col sm:px-6 sm:py-4 lg:flex-row lg:items-center lg:justify-between'>
              <div className='min-w-0 space-y-1 sm:flex sm:w-full sm:items-center sm:gap-4 sm:space-y-0 lg:flex-1'>
                <div className='flex min-h-8 items-center justify-between gap-3 sm:justify-start'>
                  <p className='text-sm font-medium' role='status'>
                    {selectedFiles.length > 0
                      ? t('files.picker.selectedCount', {
                          count: selectedFiles.length,
                        })
                      : t('files.picker.selectionHint')}
                  </p>
                  {selectedFiles.length > 0 && (
                    <Button
                      type='button'
                      variant='ghost'
                      className='text-primary h-11 px-2'
                      onClick={() => {
                        pendingUrlsRef.current.clear()
                        setSelectedFiles([])
                      }}
                    >
                      {t('files.picker.clearSelection')}
                    </Button>
                  )}
                </div>
                {selectedFiles.length > 0 && (
                  <div
                    className='flex max-w-full gap-2 overflow-x-auto py-1 sm:order-first sm:max-w-64'
                    aria-label={t('files.picker.selectedFiles')}
                  >
                    {selectedFiles.map((file) => (
                      <button
                        key={file.public_id}
                        type='button'
                        onClick={() => toggleFile(file)}
                        className='bg-muted focus-visible:ring-ring relative flex size-11 shrink-0 items-center justify-center rounded-md border outline-none focus-visible:ring-2'
                        aria-label={t('files.picker.removeSelection', {
                          name: file.original_name,
                        })}
                        title={file.original_name}
                      >
                        <span className='size-full overflow-hidden rounded-md'>
                          <FilePreviewThumbnail
                            file={file}
                            transformations='w_80,h_80,c_fit,q_75'
                            className='object-contain'
                            hoverToPlay={false}
                          />
                        </span>
                        <span className='bg-background text-foreground absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full border'>
                          <X className='size-3' aria-hidden='true' />
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className='flex w-full shrink-0 items-center gap-2 lg:w-auto'>
                <Button
                  type='button'
                  variant='outline'
                  className='hidden min-h-11 lg:inline-flex'
                  onClick={() => handleOpenChange(false)}
                >
                  {t('buttons.cancel')}
                </Button>
                <Button
                  type='button'
                  className='min-h-12 w-full lg:min-h-11 lg:w-auto lg:min-w-36'
                  disabled={selectedFiles.length === 0 || isUploading}
                  onClick={handleConfirm}
                >
                  {isUploading ? (
                    <>
                      <Loader2
                        className='size-4 animate-spin'
                        aria-hidden='true'
                      />
                      {t('files.picker.uploadInProgress')}
                    </>
                  ) : multiple && selectedFiles.length > 0 ? (
                    t('files.picker.selectCount', {
                      count: selectedFiles.length,
                    })
                  ) : (
                    t('files.picker.select')
                  )}
                </Button>
              </div>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
