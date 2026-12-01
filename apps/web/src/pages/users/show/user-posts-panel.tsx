import { useCallback, useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { parseAsString } from 'nuqs'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { restApiErrorHandler } from '@/lib/rest-api-handler'
import {
  useRestResourceTable,
  type RestResourceQueryBuilderFn,
} from '@/hooks/use-rest-resource-table'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { DeleteAlertDialog } from '@/components/common/delete-alert-dialog'
import { DataTable } from '@/components/data-table/data-table'
import { DataTableSortList } from '@/components/data-table/data-table-sort-list'
import { DataTableToolbar } from '@/components/data-table/data-table-toolbar'
import { getPostsTableColumns } from '@/pages/posts/columns'
import { PostDetail } from '@/pages/posts/components/detail'
import { PostStatusEditor } from '@/pages/posts/components/status-editor'
import {
  apiDeleteAdminPost,
  apiGetAdminPostById,
  apiToggleAdminPostFeature,
  useDataAdminPostsOverview,
} from '@/pages/posts/queries'
import { PostColumnKey, type Post } from '@/pages/posts/schema'

const userPostsFilterParsers = {
  title: parseAsString,
  postType: parseAsString,
  status: parseAsString,
} as const

export function UserPostsPanel({ userId }: { userId: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()

  const [viewingPost, setViewingPost] = useState<Post | null>(null)
  const [statusEditPost, setStatusEditPost] = useState<Post | null>(null)
  const [deletingPost, setDeletingPost] = useState<Post | null>(null)

  const handleViewPost = useCallback(async (post: Post) => {
    setViewingPost(post)
    try {
      const fullPost = await apiGetAdminPostById(post.id)
      setViewingPost(fullPost)
    } catch {
      // Keep summary view if detail fetch fails
    }
  }, [])

  const featureMutation = useMutation({
    mutationFn: apiToggleAdminPostFeature,
    onSuccess: () => {
      toast.success(
        t('posts.messages.featureUpdated', 'Updated featured status')
      )
      queryClient.invalidateQueries({ queryKey: ['admin-posts'] })
    },
    onError: restApiErrorHandler,
  })

  const deleteMutation = useMutation({
    mutationFn: apiDeleteAdminPost,
    onSuccess: () => {
      toast.success(t('posts.messages.deleted', 'Post deleted'))
      setDeletingPost(null)
      queryClient.invalidateQueries({ queryKey: ['admin-posts'] })
    },
    onError: restApiErrorHandler,
  })

  const columns = useMemo(
    () =>
      getPostsTableColumns({
        onView: handleViewPost,
        onStatusChange: (post) => setStatusEditPost(post),
        onToggleFeature: (post, isFeatured) =>
          featureMutation.mutate({ id: post.id, isFeatured }),
        onDelete: (post) => setDeletingPost(post),
      }),
    [featureMutation, handleViewPost]
  )

  const buildQuery: RestResourceQueryBuilderFn<typeof userPostsFilterParsers> =
    useCallback(
      (builder, filter) => {
        builder.filter('authorId', userId)
        if (filter.title) {
          builder.filter('search', filter.title)
        }
        if (filter.postType) {
          builder.filter('postType', filter.postType)
        }
        if (filter.status) {
          builder.filter('status', filter.status)
        }
      },
      [userId]
    )

  const {
    table,
    data = [],
    meta,
    isFetching,
  } = useRestResourceTable<Post, typeof userPostsFilterParsers>({
    columns,
    filterParsers: userPostsFilterParsers,
    queryHook: useDataAdminPostsOverview,
    buildQuery,
    initialState: {
      columnPinning: { right: ['actions'] },
      columnVisibility: { author: false },
      sorting: [{ id: PostColumnKey.createdAt, desc: true }],
    },
  })

  return (
    <>
      <DataTable
        table={table}
        isFetching={isFetching}
        totalRows={meta?.totalItems ?? data.length}
        onClickRowAction={handleViewPost}
      >
        <DataTableToolbar table={table}>
          <DataTableSortList table={table} />
        </DataTableToolbar>
      </DataTable>

      <Dialog
        open={Boolean(viewingPost)}
        onOpenChange={(open) => {
          if (!open) setViewingPost(null)
        }}
      >
        <DialogContent className='max-h-[90vh] max-w-4xl overflow-y-auto'>
          <DialogHeader>
            <DialogTitle className='sr-only'>
              {viewingPost?.title ?? ''}
            </DialogTitle>
          </DialogHeader>
          <PostDetail post={viewingPost} />
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(statusEditPost)}
        onOpenChange={(open) => {
          if (!open) setStatusEditPost(null)
        }}
      >
        <DialogContent className='max-w-lg'>
          <DialogHeader>
            <DialogTitle className='sr-only'>
              {statusEditPost?.title ?? ''}
            </DialogTitle>
          </DialogHeader>
          <PostStatusEditor
            post={statusEditPost}
            onClose={() => setStatusEditPost(null)}
            onSuccess={() => {
              queryClient.invalidateQueries({ queryKey: ['admin-posts'] })
              setStatusEditPost(null)
            }}
          />
        </DialogContent>
      </Dialog>

      <DeleteAlertDialog
        open={Boolean(deletingPost)}
        onOpenChange={(open) => {
          if (!open) setDeletingPost(null)
        }}
        title={t('posts.delete.title', 'Delete Post')}
        description={t(
          'posts.delete.description',
          'Are you sure you want to delete this post?'
        )}
        isLoading={deleteMutation.isPending}
        handleDelete={() => {
          if (deletingPost) deleteMutation.mutate(deletingPost.id)
        }}
      />
    </>
  )
}
