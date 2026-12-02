import { useEffect, useRef, useState } from 'react'
import Highlight from '@tiptap/extension-highlight'
import Image from '@tiptap/extension-image'
import Placeholder from '@tiptap/extension-placeholder'
import TextAlign from '@tiptap/extension-text-align'
import Underline from '@tiptap/extension-underline'
import { useEditor, type AnyExtension } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { ImagePlusIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import { FilePickerDialog } from '@/pages/files/file-picker-dialog'
import { Link } from './extensions'
import { RichTextEditor } from './rich-text-editor'
import './style.css'
import { debounce } from './utils'

interface Props {
  output: 'html' | 'text' | 'json'
  content: string | undefined
  onChangeContent: (value: string) => void
  disabled?: boolean
  className?: string
  extensions?: AnyExtension[]
  placeholder?: string
}

function serializeEditorOutput(
  editor: NonNullable<ReturnType<typeof useEditor>>,
  output: Props['output']
): string {
  if (output === 'text') return editor.getText()
  if (output === 'json') return JSON.stringify(editor.getJSON())
  return editor.getHTML()
}

const defaultExtensions: AnyExtension[] = [
  StarterKit.configure({
    link: false,
    underline: false,
  }),
  Underline,
  TextAlign.configure({ types: ['heading', 'paragraph'] }),
  Highlight,
  Image,
  Link,
  Placeholder.configure({
    placeholder: 'Start writing...',
  }),
]

function TiptapEditor({
  className,
  output,
  content,
  onChangeContent,
  disabled = false,
  extensions,
  placeholder,
}: Props) {
  const { t } = useTranslation()
  const [isImagePickerOpen, setIsImagePickerOpen] = useState(false)

  const onChangeRef = useRef(onChangeContent)
  useEffect(() => {
    onChangeRef.current = onChangeContent
  }, [onChangeContent])

  const debouncedOnChangeRef = useRef(
    debounce((value: string) => {
      onChangeRef.current(value)
    }, 300)
  )

  const resolvedExtensions = extensions ?? [
    ...defaultExtensions.slice(0, -1),
    Placeholder.configure({
      placeholder:
        placeholder || t('common.editor.placeholder', 'Start writing...'),
    }),
  ]

  const editor = useEditor({
    content: content || '',
    editable: !disabled,
    extensions: resolvedExtensions,
    immediatelyRender: false,
    onUpdate: ({ editor: activeEditor }) => {
      const value = serializeEditorOutput(activeEditor, output)
      debouncedOnChangeRef.current(value)
    },
  })

  useEffect(() => {
    editor?.setEditable(!disabled, false)
  }, [editor, disabled])

  useEffect(() => {
    if (!editor || editor.isDestroyed) {
      return
    }

    const nextContent = content || ''
    const currentContent = serializeEditorOutput(editor, output)

    if (nextContent !== currentContent) {
      editor.commands.setContent(nextContent, { emitUpdate: false })
    }
  }, [editor, content, output])

  return (
    <div className={cn('relative w-full min-w-0', className)}>
      <RichTextEditor editor={editor} editable={!disabled}>
        <RichTextEditor.Toolbar sticky>
          <RichTextEditor.ControlsGroup>
            <RichTextEditor.Undo />
            <RichTextEditor.Redo />
          </RichTextEditor.ControlsGroup>

          <RichTextEditor.ControlsGroup>
            <RichTextEditor.H1 />
            <RichTextEditor.H2 />
            <RichTextEditor.H3 />
          </RichTextEditor.ControlsGroup>

          <RichTextEditor.ControlsGroup>
            <RichTextEditor.Bold />
            <RichTextEditor.Italic />
            <RichTextEditor.Underline />
            <RichTextEditor.Strikethrough />
            <RichTextEditor.Highlight />
            <RichTextEditor.Code />
            <RichTextEditor.ClearFormatting />
          </RichTextEditor.ControlsGroup>

          <RichTextEditor.ControlsGroup>
            <RichTextEditor.BulletList />
            <RichTextEditor.OrderedList />
            <RichTextEditor.Blockquote />
            <RichTextEditor.CodeBlock />
            <RichTextEditor.Hr />
          </RichTextEditor.ControlsGroup>

          <RichTextEditor.ControlsGroup>
            <RichTextEditor.AlignLeft />
            <RichTextEditor.AlignCenter />
            <RichTextEditor.AlignRight />
            <RichTextEditor.AlignJustify />
          </RichTextEditor.ControlsGroup>

          <RichTextEditor.ControlsGroup>
            <RichTextEditor.Link />
            <RichTextEditor.Unlink />
            <RichTextEditor.Tooltip
              label={t('common.editor.insertImage', 'Insert image')}
            >
              <RichTextEditor.Control
                aria-label={t('common.editor.insertImage', 'Insert image')}
                onClick={() => setIsImagePickerOpen(true)}
              >
                <ImagePlusIcon className='rte-editor-icon' />
              </RichTextEditor.Control>
            </RichTextEditor.Tooltip>
          </RichTextEditor.ControlsGroup>
        </RichTextEditor.Toolbar>

        {editor && <RichTextEditor.BubbleMenu editor={editor} />}
        <RichTextEditor.Content className='min-h-[260px]' />
        <RichTextEditor.Footer />
      </RichTextEditor>

      <FilePickerDialog
        open={isImagePickerOpen}
        onOpenChange={setIsImagePickerOpen}
        mode='file'
        accept='image/*'
        onValueChange={(file) => {
          if (file?.url && editor) {
            editor
              .chain()
              .focus()
              .setImage({ src: file.url, alt: file.original_name ?? '' })
              .run()
          }
        }}
      />
    </div>
  )
}

export default TiptapEditor
export { TiptapEditor }
