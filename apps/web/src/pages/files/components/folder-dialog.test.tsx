import { useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { FolderDialog } from './folder-dialog'

vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({ t: (key: string) => key }),
}))

function withProviders(content: React.ReactNode) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>{content}</MemoryRouter>
    </QueryClientProvider>
  )
}

describe('folder creation validation', () => {
  it('does not report the folder just created as a duplicate while the list refresh is still pending', async () => {
    let finishRefresh: () => void = () => {}
    const refresh = new Promise<void>((resolve) => {
      finishRefresh = resolve
    })
    const onOpenChange = vi.fn()
    const onSubmit = vi.fn()
    function Harness() {
      const [folders, setFolders] = useState<string[]>([])
      return (
        <FolderDialog
          page
          open
          title='Create folder'
          submitLabel='Create folder'
          existingFolders={folders}
          onOpenChange={onOpenChange}
          onSubmit={async (name) => {
            onSubmit(name)
            setFolders([name])
            await refresh
          }}
        />
      )
    }
    withProviders(<Harness />)
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: 'photos' },
    })
    fireEvent.click(
      screen.getAllByRole('button', { name: 'Create folder' })[0]!
    )
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith('photos'))
    expect(
      screen.queryByText('files.folders.alreadyExists')
    ).not.toBeInTheDocument()
    expect(screen.getByRole('textbox')).toBeDisabled()

    await act(async () => finishRefresh())
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
    expect(
      screen.queryByText('files.folders.alreadyExists')
    ).not.toBeInTheDocument()
  })

  it('still prevents submitting a name that already existed before creation', () => {
    const onSubmit = vi.fn()
    withProviders(
      <FolderDialog
        page
        open
        title='Create folder'
        submitLabel='Create folder'
        existingFolders={['photos']}
        onOpenChange={vi.fn()}
        onSubmit={onSubmit}
      />
    )
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: 'Photos' },
    })
    expect(screen.getByText('files.folders.alreadyExists')).toBeInTheDocument()
    expect(
      screen.getAllByRole('button', { name: 'Create folder' })[0]
    ).toBeDisabled()
    expect(onSubmit).not.toHaveBeenCalled()
  })
})
