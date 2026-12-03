import { type PropsWithChildren } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiUploadFile } from './queries'
import type { FileSchema } from './schema'
import { useFilePickerUploads } from './use-file-picker-uploads'

vi.mock('./queries', () => ({
  apiUploadFile: vi.fn(),
  fileQueryKeys: { all: ['files'], folders: ['file-folders'] },
}))

function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const onUploaded = vi.fn()
  const wrapper = ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  const hook = renderHook(
    ({ open }) => useFilePickerUploads({ open, onUploaded }),
    { wrapper, initialProps: { open: true } }
  )
  return { ...hook, onUploaded }
}

const saved = (name: string) =>
  ({
    public_id: name,
    original_name: name,
    url: `https://assets.example/${name}`,
  }) as FileSchema

describe('file picker uploads', () => {
  beforeEach(() => vi.clearAllMocks())

  it('keeps successful files selected when another upload fails, and retries only the failed file in its original folder', async () => {
    vi.mocked(apiUploadFile)
      .mockResolvedValueOnce(saved('first.jpg'))
      .mockRejectedValueOnce(new Error('Network unavailable'))
      .mockResolvedValueOnce(saved('third.jpg'))
      .mockResolvedValueOnce(saved('second.jpg'))
    const { result, onUploaded } = setup()
    const files = ['first.jpg', 'second.jpg', 'third.jpg'].map(
      (name) => new File(['photo'], name, { type: 'image/jpeg' })
    )
    act(() => result.current.uploadFiles(files, 'CMS/portraits'))
    await waitFor(() => expect(result.current.isUploading).toBe(false))
    expect(result.current.uploads.map((item) => item.status)).toEqual([
      'completed',
      'failed',
      'completed',
    ])
    expect(onUploaded.mock.calls.map(([file]) => file.original_name)).toEqual([
      'first.jpg',
      'third.jpg',
    ])

    act(() => result.current.retryUpload(result.current.uploads[1]!))
    await waitFor(() =>
      expect(result.current.uploads[1]?.status).toBe('completed')
    )
    expect(apiUploadFile).toHaveBeenCalledTimes(4)
    expect(apiUploadFile).toHaveBeenLastCalledWith(
      expect.objectContaining({ file: files[1], folder: 'CMS/portraits' })
    )
    expect(onUploaded.mock.calls.map(([file]) => file.original_name)).toEqual([
      'first.jpg',
      'third.jpg',
      'second.jpg',
    ])
  })

  it('aborts on close and ignores a late response from a previous picker session', async () => {
    let finishFirst: (file: FileSchema) => void = () => {}
    vi.mocked(apiUploadFile).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishFirst = resolve
        })
    )
    const { result, rerender, onUploaded } = setup()
    act(() =>
      result.current.uploadFiles([new File(['photo'], 'old.jpg')], null)
    )
    const signal = vi.mocked(apiUploadFile).mock.calls[0]?.[0].signal
    rerender({ open: false })
    expect(signal?.aborted).toBe(true)
    expect(result.current.uploads).toEqual([])

    rerender({ open: true })
    vi.mocked(apiUploadFile).mockResolvedValueOnce(saved('new.jpg'))
    act(() =>
      result.current.uploadFiles([new File(['photo'], 'new.jpg')], 'CMS')
    )
    await waitFor(() => expect(onUploaded).toHaveBeenCalledTimes(1))
    await act(async () => finishFirst(saved('old.jpg')))
    expect(onUploaded).toHaveBeenCalledTimes(1)
    expect(result.current.uploads.map((entry) => entry.file.name)).toEqual([
      'new.jpg',
    ])
  })
})
