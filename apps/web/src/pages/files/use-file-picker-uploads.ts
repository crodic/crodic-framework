import { useCallback, useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { generateId } from '@/lib/id'
import { apiUploadFile, fileQueryKeys } from './queries'
import type { FileSchema } from './schema'

export type PickerUpload = {
  id: string
  file: File
  folder: string | null
  status: 'queued' | 'uploading' | 'completed' | 'failed'
  progress: number
  uploaded?: FileSchema
  error?: string
}

export function useFilePickerUploads({
  open,
  onUploaded,
}: {
  open: boolean
  onUploaded: (file: FileSchema) => void
}) {
  const queryClient = useQueryClient()
  const [uploads, setUploads] = useState<PickerUpload[]>([])
  const [isUploading, setIsUploading] = useState(false)
  const controllerRef = useRef<AbortController | null>(null)
  const onUploadedRef = useRef(onUploaded)
  useEffect(() => {
    onUploadedRef.current = onUploaded
  }, [onUploaded])

  const cancelUploads = useCallback(() => {
    controllerRef.current?.abort()
    controllerRef.current = null
    setIsUploading(false)
  }, [])

  useEffect(() => {
    if (!open) {
      cancelUploads()
      setUploads([])
    }
    return () => {
      controllerRef.current?.abort()
      controllerRef.current = null
    }
  }, [open, cancelUploads])

  const runUploads = useCallback(
    async (entries: PickerUpload[]) => {
      if (controllerRef.current) return
      const controller = new AbortController()
      controllerRef.current = controller
      setIsUploading(true)
      const update = (id: string, changes: Partial<PickerUpload>) => {
        if (controller.signal.aborted) return
        setUploads((current) =>
          current.map((item) =>
            item.id === id ? { ...item, ...changes } : item
          )
        )
      }

      try {
        for (const entry of entries) {
          if (controller.signal.aborted) break
          update(entry.id, {
            status: 'uploading',
            progress: 0,
            error: undefined,
          })
          try {
            const uploaded = await apiUploadFile({
              file: entry.file,
              folder: entry.folder,
              optimize: true,
              signal: controller.signal,
              onProgress: (progress) => update(entry.id, { progress }),
            })
            if (controller.signal.aborted) break
            update(entry.id, { status: 'completed', progress: 100, uploaded })
            onUploadedRef.current(uploaded)
          } catch (error) {
            if (controller.signal.aborted) break
            update(entry.id, {
              status: 'failed',
              error: error instanceof Error ? error.message : undefined,
            })
          }
        }
      } finally {
        // Refresh even after cancellation: earlier files in the batch may be saved.
        void queryClient.invalidateQueries({ queryKey: fileQueryKeys.all })
        void queryClient.invalidateQueries({ queryKey: fileQueryKeys.folders })
        if (controllerRef.current === controller) {
          controllerRef.current = null
          setIsUploading(false)
        }
      }
    },
    [queryClient]
  )

  const uploadFiles = useCallback(
    (files: File[], folder: string | null) => {
      if (controllerRef.current || files.length === 0) return
      const entries: PickerUpload[] = files.map((file) => ({
        id: generateId(),
        file,
        folder,
        status: 'queued',
        progress: 0,
      }))
      setUploads((current) => [...current, ...entries])
      void runUploads(entries)
    },
    [runUploads]
  )

  const retryUpload = useCallback(
    (entry: PickerUpload) => {
      if (entry.status === 'failed') void runUploads([entry])
    },
    [runUploads]
  )

  return { uploads, isUploading, uploadFiles, retryUpload, cancelUploads }
}
