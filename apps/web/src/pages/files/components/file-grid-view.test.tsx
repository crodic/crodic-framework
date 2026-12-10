import i18n from '@/i18n'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NuqsTestingAdapter } from 'nuqs/adapters/testing'
import { expect, it, vi } from 'vitest'
import { useDataTable } from '@/hooks/use-data-table'
import { FilesTableActionBar } from '../file-table-action-bar'
import { fileSchema } from '../schema'
import { FileGridView } from './file-grid-view'

const files = [
  fileSchema.parse({
    id: '1',
    public_id: 'file-1',
    folder: null,
    original_name: 'document.txt',
    path: 'document.txt',
    hash: 'hash',
    mime: 'text/plain',
    size: 100,
    width: null,
    height: null,
    duration: null,
    resource_type: 'raw',
    status: 'active',
    url: 'https://example.com/document.txt',
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
  }),
]

it('updates file grid checkboxes and bulk actions together when selection changes', async () => {
  await i18n.changeLanguage('en')
  const onDelete = vi.fn()
  const noop = vi.fn()
  function Demo() {
    const { table } = useDataTable({
      mode: 'client',
      columns: [{ accessorKey: 'original_name' }],
      data: files,
      getRowId: (file) => file.public_id,
      enableVisibilityPersistence: false,
      enableOrderPersistence: false,
    })
    return (
      <>
        <FileGridView
          files={files}
          table={table}
          inspectedFile={null}
          onInspectFile={noop}
          onPreviewFile={noop}
          onCopyUrl={noop}
          onMoveFile={noop}
          onDeleteFile={noop}
          canDelete
        />
        <FilesTableActionBar table={table} onDelete={onDelete} />
      </>
    )
  }
  render(
    <NuqsTestingAdapter hasMemory>
      <Demo />
    </NuqsTestingAdapter>
  )
  const user = userEvent.setup()
  const checkbox = screen.getByRole('checkbox')
  expect(checkbox).not.toBeChecked()
  await user.click(checkbox)
  expect(checkbox).toBeChecked()
  await user.click(screen.getByRole('button', { name: /delete/i }))
  expect(onDelete).toHaveBeenCalledWith(files)
  expect(checkbox).not.toBeChecked()
  await user.click(checkbox)
  expect(checkbox).toBeChecked()
  await user.click(screen.getByRole('button', { name: /clear selection/i }))
  expect(checkbox).not.toBeChecked()
})
