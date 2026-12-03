import { useState } from 'react'
import { format } from 'date-fns'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeftIcon,
  Award,
  BadgeCheckIcon,
  Crown,
  EditIcon,
  HeartIcon,
  ImagesIcon,
  Loader2,
  RotateCcw,
  TrashIcon,
  TrophyIcon,
  UsersIcon,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth-store'
import { restApiErrorHandler } from '@/lib/rest-api-handler'
import { useBreadcrumb } from '@/hooks/use-breadcrumb'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { DeleteAlertDialog } from '@/components/common/delete-alert-dialog'
import { DescriptionItem, Descriptions } from '@/components/common/descriptions'
import { RestoreAlertDialog } from '@/components/common/restore-alert-dialog'
import DataLoader from '@/components/layout/data-loader'
import { Main } from '@/components/layout/main'
import { PageHeader } from '@/components/layout/page-shell'
import { AdminFramePreview } from '@/pages/cosplayer-levels/frame-preview'
import { apiGetUserLevelSummary } from '@/pages/cosplayer-levels/queries'
import { NotFoundError } from '@/pages/errors/not-found-error'
import {
  AdjustCosplayerLevelDialog,
  GrantUserFrameDialog,
} from '../cosplayer-level-dialogs'
import {
  apiDeleteUser,
  apiHandleCosplayerRequest,
  apiHardDeleteUser,
  apiRestoreUser,
  useDataGetUserDetail,
} from '../queries'
import { UserCharactersPanel } from './user-characters-panel'
import { UserPostsPanel } from './user-posts-panel'

export function PageUserShow() {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const params = useParams()
  const id = params.id as string
  const ability = useAuthStore((s) => s.ability)
  const canRestore =
    ability.can('update', 'USER') ||
    (ability as any).can('restore', 'USER') ||
    ability.can('manage', 'all')
  const { data, isFetching } = useDataGetUserDetail(id)
  const isDeleted = Boolean(data?.deletedAt)
  const isPendingRequest =
    Boolean(data?.cosplayerRequestPending) ||
    Boolean(data?.notifications?.cosplayerRoleRequested)
  const [isShowDeleteDialog, setIsShowDeleteDialog] = useState(false)
  const [isShowHardDeleteDialog, setIsShowHardDeleteDialog] = useState(false)
  const [isShowRestoreDialog, setIsShowRestoreDialog] = useState(false)
  const [isShowLevelDialog, setIsShowLevelDialog] = useState(false)
  const [isShowGrantFrameDialog, setIsShowGrantFrameDialog] = useState(false)

  const { data: levelSummary } = useQuery({
    queryKey: ['admin-user-level-summary', id],
    queryFn: () => apiGetUserLevelSummary(id),
    enabled: Boolean(data?.cosplayerProfile),
  })

  const activeFrame = levelSummary?.frames.find(
    (f) => f.id === levelSummary.equippedFrameId
  )

  const userName = data?.fullName || data?.email || (id ? `#${id}` : '')

  useBreadcrumb([
    { title: t('navigation.management.users', 'Users'), href: '/users' },
    { title: userName },
  ])

  const handleCosplayerRequestMutation = useMutation({
    mutationFn: apiHandleCosplayerRequest,
    onSuccess: async (_res, vars) => {
      await queryClient.invalidateQueries({ queryKey: ['users'] })
      await queryClient.invalidateQueries({ queryKey: ['user', id] })
      toast.success(
        vars.approved
          ? 'Đã phê duyệt người dùng trở thành Cosplayer'
          : 'Đã từ chối yêu cầu trở thành Cosplayer'
      )
    },
    onError: restApiErrorHandler,
  })

  const deleteUserMutation = useMutation({
    mutationFn: apiDeleteUser,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['users'],
      })
      toast.success(
        t(
          'users.messages.softDeleteSuccess',
          'Đã đưa người dùng vào thùng rác thành công (có thể khôi phục trong 30 ngày)'
        )
      )
      setIsShowDeleteDialog(false)
      navigate('/users')
    },
    onError: restApiErrorHandler,
  })

  const hardDeleteUserMutation = useMutation({
    mutationFn: apiHardDeleteUser,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['users'],
      })
      toast.success(
        t(
          'users.messages.hardDeleteSuccess',
          'Đã xóa vĩnh viễn người dùng và toàn bộ dữ liệu liên quan khỏi hệ thống'
        )
      )
      setIsShowHardDeleteDialog(false)
      navigate('/users')
    },
    onError: restApiErrorHandler,
  })

  const restoreUserMutation = useMutation({
    mutationFn: apiRestoreUser,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['users'],
      })
      queryClient.invalidateQueries({
        queryKey: ['user', id],
      })
      toast.success(
        t('users.messages.restoreSuccess', 'User restored successfully')
      )
      setIsShowRestoreDialog(false)
    },
    onError: restApiErrorHandler,
  })

  const handleDelete = () => {
    if (params.id) {
      deleteUserMutation.mutate(id)
    }
  }

  if (isFetching) return <DataLoader />

  if (!data) {
    return <NotFoundError />
  }

  return (
    <>
      {isShowDeleteDialog && (
        <DeleteAlertDialog
          open={isShowDeleteDialog}
          onOpenChange={(open) => setIsShowDeleteDialog(open)}
          handleDelete={handleDelete}
          isLoading={deleteUserMutation.isPending}
          title={t(
            'users.deleteDialog.softTitle',
            'Đưa người dùng vào thùng rác?'
          )}
          description={t(
            'users.deleteDialog.softDesc',
            'Tài khoản người dùng sẽ bị vô hiệu hóa và chuyển vào thùng rác. Toàn bộ bài viết, bộ ảnh và hồ sơ Cosplayer sẽ tạm ẩn. Hệ thống sẽ tự động xóa vĩnh viễn sau 30 ngày nếu không được khôi phục.'
          )}
          confirmText={t('users.deleteDialog.softConfirm', 'Đưa vào thùng rác')}
        />
      )}

      {isShowHardDeleteDialog && (
        <DeleteAlertDialog
          open={isShowHardDeleteDialog}
          onOpenChange={(open) => setIsShowHardDeleteDialog(open)}
          handleDelete={() => hardDeleteUserMutation.mutate(id)}
          isLoading={hardDeleteUserMutation.isPending}
          title={t('users.deleteDialog.hardTitle', 'Xóa vĩnh viễn người dùng?')}
          description={t(
            'users.deleteDialog.hardDesc',
            'CẢNH BÁO NGUY HIỂM: Hành động này KHÔNG THỂ HOÀN TÁC! Toàn bộ tài khoản, hồ sơ Cosplayer, bài viết, bình luận, bộ sưu tập và toàn bộ dữ liệu của người dùng này sẽ bị xóa sạch hoàn toàn khỏi máy chủ ngay lập tức.'
          )}
          confirmText={t('users.deleteDialog.hardConfirm', 'Xóa vĩnh viễn')}
        />
      )}

      {isShowRestoreDialog && (
        <RestoreAlertDialog
          open={isShowRestoreDialog}
          onOpenChange={(open) => setIsShowRestoreDialog(open)}
          handleRestore={() => restoreUserMutation.mutate(id)}
          isLoading={restoreUserMutation.isPending}
        />
      )}

      {isShowLevelDialog && data.cosplayerProfile && (
        <AdjustCosplayerLevelDialog
          open={isShowLevelDialog}
          onOpenChange={setIsShowLevelDialog}
          userId={id}
          displayName={data.cosplayerProfile.displayName}
          currentLevel={levelSummary?.level ?? data.cosplayerProfile.level ?? 1}
          currentExp={levelSummary?.exp ?? data.cosplayerProfile.exp ?? 0}
        />
      )}

      {isShowGrantFrameDialog && data.cosplayerProfile && (
        <GrantUserFrameDialog
          open={isShowGrantFrameDialog}
          onOpenChange={setIsShowGrantFrameDialog}
          userId={id}
          displayName={data.cosplayerProfile.displayName}
        />
      )}

      <Main className='flex-1'>
        <PageHeader
          title={data?.fullName || t('users.show.title')}
          description={t('users.show.description')}
          actions={
            <div className='flex flex-wrap items-center gap-2'>
              <Button
                variant='outline'
                type='button'
                onClick={() => {
                  void navigate(-1)
                }}
              >
                <ArrowLeftIcon className='size-4' aria-hidden='true' />
                {t('buttons.cancel')}
              </Button>
              {isDeleted ? (
                <div className='flex items-center gap-2'>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      {canRestore ? (
                        <Button
                          variant='outline-success'
                          type='button'
                          onClick={() => setIsShowRestoreDialog(true)}
                          disabled={restoreUserMutation.isPending}
                        >
                          {restoreUserMutation.isPending ? (
                            <Loader2
                              className='size-4 animate-spin'
                              aria-hidden='true'
                            />
                          ) : (
                            <RotateCcw className='size-4' aria-hidden='true' />
                          )}
                          {t('buttons.restore', 'Restore')}
                        </Button>
                      ) : (
                        <span className='inline-block cursor-not-allowed'>
                          <Button
                            variant='outline'
                            type='button'
                            disabled
                            className='text-muted-foreground border-primary/30 opacity-50'
                          >
                            <RotateCcw className='size-4' aria-hidden='true' />
                            {t('buttons.restore', 'Restore')}
                          </Button>
                        </span>
                      )}
                    </TooltipTrigger>
                    <TooltipContent>
                      {canRestore
                        ? t('buttons.restore', 'Restore')
                        : t(
                            'users.errors.noPermissionRestore',
                            'Bạn không có quyền khôi phục người dùng này. Vui lòng liên hệ Quản trị viên cấp cao.'
                          )}
                    </TooltipContent>
                  </Tooltip>

                  <Button
                    variant='destructive'
                    type='button'
                    onClick={() => setIsShowHardDeleteDialog(true)}
                    disabled={hardDeleteUserMutation.isPending}
                  >
                    <TrashIcon className='size-4' aria-hidden='true' />
                    {t('users.actions.hardDelete', 'Xóa vĩnh viễn')}
                  </Button>
                </div>
              ) : (
                <>
                  <Button onClick={() => navigate(`/users/${data?.id}/edit`)}>
                    <EditIcon className='size-4' aria-hidden='true' />
                    {t('buttons.edit')}
                  </Button>
                  <Button
                    variant='destructive'
                    onClick={() => setIsShowDeleteDialog(true)}
                  >
                    <TrashIcon className='size-4' aria-hidden='true' />
                    {t('buttons.delete')}
                  </Button>
                </>
              )}
            </div>
          }
        />

        {isDeleted && (
          <div className='border-destructive/40 bg-destructive/10 text-destructive dark:bg-destructive/15 flex items-center gap-2.5 rounded-lg border p-4 text-sm'>
            <RotateCcw className='size-4 shrink-0' aria-hidden='true' />
            <span>
              {t(
                'users.show.accountDeletedNotice',
                'Tài khoản này đang ở trạng thái đã xóa ({{date}}). Khôi phục để kích hoạt lại tài khoản.',
                {
                  date: data.deletedAt
                    ? format(new Date(data.deletedAt), 'dd/MM/yyyy HH:mm')
                    : '',
                }
              )}
            </span>
          </div>
        )}

        {isPendingRequest && (
          <div className='border-primary/40 bg-primary/10 flex flex-col justify-between gap-3 rounded-lg border p-4 sm:flex-row sm:items-center'>
            <div>
              <p className='text-primary dark:text-primary text-sm font-semibold'>
                Người dùng này đã gửi yêu cầu nâng cấp vai trò Cosplayer
              </p>
              <p className='text-muted-foreground text-xs'>
                Xem xét thông tin hồ sơ và phê duyệt hoặc từ chối yêu cầu.
              </p>
            </div>
            <div className='flex items-center gap-2'>
              <Button
                variant='outline'
                size='sm'
                disabled={handleCosplayerRequestMutation.isPending}
                onClick={() =>
                  handleCosplayerRequestMutation.mutate({
                    id,
                    approved: false,
                  })
                }
              >
                Từ chối
              </Button>
              <Button
                size='sm'
                disabled={handleCosplayerRequestMutation.isPending}
                onClick={() =>
                  handleCosplayerRequestMutation.mutate({
                    id,
                    approved: true,
                  })
                }
              >
                Phê duyệt Cosplayer
              </Button>
            </div>
          </div>
        )}

        <Tabs defaultValue='overview' className='space-y-6'>
          <TabsList>
            <TabsTrigger value='overview'>
              {t('users.show.tabs.overview')}
            </TabsTrigger>
            <TabsTrigger value='posts'>
              <ImagesIcon className='mr-1.5 size-4' />
              {t('users.show.tabs.posts')}
            </TabsTrigger>
            <TabsTrigger value='characters'>
              <UsersIcon className='mr-1.5 size-4' />
              {t('users.show.tabs.characters')}
              {data?.cosplayerProfile?.charactersCount !== undefined && (
                <Badge
                  variant='secondary'
                  className='ml-1.5 px-1.5 py-0 text-[10px]'
                >
                  {data.cosplayerProfile.charactersCount}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>

          <TabsContent value='overview' className='space-y-6'>
            <div className='grid gap-6 md:grid-cols-[260px_1fr]'>
              <Card
                className={`h-max overflow-hidden ${data?.cosplayerProfile?.coverUrl ? 'pt-0' : ''}`}
              >
                {data?.cosplayerProfile?.coverUrl && (
                  <img
                    src={data.cosplayerProfile.coverUrl}
                    alt={data.cosplayerProfile.displayName}
                    className='h-28 w-full object-cover'
                  />
                )}
                <CardContent
                  className={data?.cosplayerProfile?.coverUrl ? 'pt-0' : ''}
                >
                  <div className='flex flex-col items-center gap-3 text-center'>
                    <div
                      className={`relative inline-flex size-24 shrink-0 items-center justify-center ${
                        data?.cosplayerProfile?.coverUrl ? '-mt-12' : ''
                      }`}
                    >
                      <Avatar
                        className={`size-24 border ${
                          data?.cosplayerProfile?.coverUrl
                            ? 'ring-background shadow-md ring-4'
                            : ''
                        }`}
                      >
                        <AvatarFallback>
                          {data?.fullName?.slice(0, 2)?.toUpperCase() || 'US'}
                        </AvatarFallback>
                        <AvatarImage
                          src={
                            data?.cosplayerProfile?.avatarUrl ??
                            data?.avatar ??
                            undefined
                          }
                          alt={data?.fullName}
                        />
                      </Avatar>
                      {activeFrame?.imageUrl && (
                        <img
                          src={activeFrame.imageUrl}
                          alt={activeFrame.name}
                          aria-hidden='true'
                          className='pointer-events-none absolute top-1/2 left-1/2 z-[2] max-w-none -translate-x-1/2 -translate-y-1/2 object-contain select-none'
                          style={{
                            width: Math.round(
                              96 * Number(activeFrame.scaleRatio ?? 1.45)
                            ),
                            height: Math.round(
                              96 * Number(activeFrame.scaleRatio ?? 1.45)
                            ),
                          }}
                        />
                      )}
                    </div>
                    <div>
                      <div className='flex items-center justify-center gap-1.5'>
                        <h3 className='text-lg font-bold'>{data?.fullName}</h3>
                        {data?.cosplayerProfile?.isVerified && (
                          <BadgeCheckIcon className='text-primary size-4' />
                        )}
                      </div>
                      {data?.username && (
                        <p className='text-muted-foreground text-xs'>
                          @{data.username}
                        </p>
                      )}
                    </div>
                    <div className='flex flex-wrap justify-center gap-1.5'>
                      {data?.cosplayerProfile && (
                        <Badge variant='secondary'>
                          {data.cosplayerProfile.roleBadge || 'Cosplayer'}
                        </Badge>
                      )}
                      {levelSummary && (
                        <Badge
                          variant='outline'
                          className='border-primary/40 text-primary tabular-nums'
                        >
                          Lv.{levelSummary.level}
                        </Badge>
                      )}
                      {data?.cosplayerProfile?.isCraftingCreator && (
                        <Badge variant='outline'>
                          {t('users.show.craftingCreator')}
                        </Badge>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>

              <div className='flex flex-col gap-6'>
                {data?.cosplayerProfile && (
                  <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
                    <Card>
                      <CardContent className='flex items-center gap-3'>
                        <TrophyIcon className='text-primary size-5 shrink-0' />
                        <div>
                          <p className='text-muted-foreground text-xs'>
                            {t('users.show.rankingScore', 'Ranking Score')}
                          </p>
                          <p className='text-lg font-bold tabular-nums'>
                            {data.cosplayerProfile.rankingScore ?? 0}
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className='flex items-center gap-3'>
                        <HeartIcon className='size-5 shrink-0 text-rose-500' />
                        <div>
                          <p className='text-muted-foreground text-xs'>
                            {t('users.show.totalLikes')}
                          </p>
                          <p className='text-lg font-bold tabular-nums'>
                            {data.cosplayerProfile.totalLikesCount ?? 0}
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className='flex items-center gap-3'>
                        <ImagesIcon className='size-5 shrink-0 text-blue-500' />
                        <div>
                          <p className='text-muted-foreground text-xs'>
                            {t('users.show.albumsCount')}
                          </p>
                          <p className='text-lg font-bold tabular-nums'>
                            {data.cosplayerProfile.albumsCount ?? 0}
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className='flex items-center gap-3'>
                        <UsersIcon className='size-5 shrink-0 text-emerald-500' />
                        <div>
                          <p className='text-muted-foreground text-xs'>
                            {t('users.show.charactersCount')}
                          </p>
                          <p className='text-lg font-bold tabular-nums'>
                            {data.cosplayerProfile.charactersCount ?? 0}
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                )}

                {data?.cosplayerProfile && (
                  <Card>
                    <CardHeader className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
                      <div>
                        <CardTitle className='flex items-center gap-2'>
                          <Crown
                            className='text-primary size-4'
                            aria-hidden='true'
                          />
                          {t(
                            'users.show.levelCardTitle',
                            'Cosplayer Level & Active Frame'
                          )}
                        </CardTitle>
                        <CardDescription>
                          {t(
                            'users.show.levelCardDesc',
                            'View current EXP progress, active avatar frame, and manage level or direct frame grants.'
                          )}
                        </CardDescription>
                      </div>
                      <div className='flex flex-wrap items-center gap-2'>
                        <Button
                          type='button'
                          size='sm'
                          variant='outline'
                          onClick={() => setIsShowLevelDialog(true)}
                        >
                          <Crown
                            className='mr-1.5 size-3.5'
                            aria-hidden='true'
                          />
                          {t(
                            'users.actions.adjustLevel',
                            'Điều chỉnh Level / EXP'
                          )}
                        </Button>
                        <Button
                          type='button'
                          size='sm'
                          variant='outline'
                          onClick={() => setIsShowGrantFrameDialog(true)}
                        >
                          <Award
                            className='mr-1.5 size-3.5'
                            aria-hidden='true'
                          />
                          {t('users.actions.grantFrames')}
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className='grid gap-4 md:grid-cols-[1fr_auto] md:items-center'>
                        <div className='space-y-2'>
                          <div className='flex flex-wrap items-center justify-between gap-2'>
                            <div className='flex items-center gap-2'>
                              <span className='text-base font-bold tabular-nums'>
                                Lv.
                                {levelSummary?.level ??
                                  data.cosplayerProfile.level ??
                                  1}
                              </span>
                              {levelSummary?.title && (
                                <Badge variant='secondary'>
                                  {levelSummary.title}
                                </Badge>
                              )}
                            </div>
                            <span className='text-muted-foreground text-xs font-medium tabular-nums'>
                              {levelSummary &&
                              levelSummary.nextLevelExp !== null
                                ? `${levelSummary.exp.toLocaleString()} / ${levelSummary.nextLevelExp.toLocaleString()} EXP`
                                : `${(levelSummary?.exp ?? data.cosplayerProfile.exp ?? 0).toLocaleString()} EXP (${t('users.show.maxLevel', 'Max Level')})`}
                            </span>
                          </div>
                          <div className='bg-muted h-2 w-full overflow-hidden rounded-full'>
                            <div
                              className='bg-primary h-full w-full origin-left rounded-full transition-transform duration-300'
                              style={{
                                transform: `scaleX(${Math.min(
                                  1,
                                  Math.max(
                                    0,
                                    (levelSummary?.progressPercent ?? 0) / 100
                                  )
                                )})`,
                              }}
                            />
                          </div>
                        </div>

                        <div className='bg-muted/40 flex items-center gap-3 rounded-lg border px-3 py-2'>
                          <AdminFramePreview
                            imageUrl={activeFrame?.imageUrl}
                            scaleRatio={activeFrame?.scaleRatio}
                            size={44}
                          />
                          <div className='min-w-0 text-xs'>
                            <div className='text-muted-foreground'>
                              {t('users.show.activeFrameLabel', 'Active Frame')}
                            </div>
                            <div className='truncate font-semibold'>
                              {activeFrame
                                ? activeFrame.name
                                : t(
                                    'users.show.noActiveFrame',
                                    'No frame equipped'
                                  )}
                            </div>
                            {activeFrame && (
                              <div className='text-muted-foreground font-mono text-[11px] tabular-nums'>
                                ×{Number(activeFrame.scaleRatio).toFixed(2)}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}

                <Card>
                  <CardHeader>
                    <CardTitle>{t('users.show.cardTitle')}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Descriptions>
                      <DescriptionItem
                        label={t('users.show.email')}
                        value={data?.email}
                      />
                      <DescriptionItem
                        label={t('users.show.fullName')}
                        value={data?.fullName}
                      />
                      <DescriptionItem
                        label={t('users.show.username', 'Username')}
                        value={data?.username ? `@${data.username}` : '—'}
                      />
                      <DescriptionItem label={t('users.show.status', 'Status')}>
                        <div className='mt-2 flex flex-wrap gap-1'>
                          {isDeleted ? (
                            <Badge variant='destructive' className='text-xs'>
                              {t('common.status.deleted', 'Deleted')}
                            </Badge>
                          ) : (
                            <Badge
                              variant='outline-success'
                              className='text-xs'
                            >
                              {t('common.status.active', 'Active')}
                            </Badge>
                          )}
                        </div>
                      </DescriptionItem>
                      <DescriptionItem
                        label={t(
                          'users.show.emailVerifiedStatus',
                          'Email Verification'
                        )}
                        value={
                          data?.verifiedAt
                            ? t('users.show.emailVerified', 'Verified')
                            : t('users.show.emailUnverified', 'Unverified')
                        }
                      />
                      <DescriptionItem
                        label={t('users.show.createdAt')}
                        value={format(
                          new Date(data.createdAt),
                          'dd/MM/yyyy HH:mm'
                        )}
                      />
                      <DescriptionItem
                        label={t('users.show.updatedAt')}
                        value={format(
                          new Date(data.updatedAt),
                          'dd/MM/yyyy HH:mm'
                        )}
                      />
                    </Descriptions>
                  </CardContent>
                </Card>

                {data && data.cosplayerProfile && (
                  <Card>
                    <CardHeader>
                      <CardTitle>
                        {t(
                          'users.show.cosplayerProfileTitle',
                          'Cosplayer Profile'
                        )}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Descriptions>
                        <DescriptionItem
                          label={t(
                            'users.show.cosplayerDisplayName',
                            'Display Name'
                          )}
                          value={data.cosplayerProfile.displayName}
                        />
                        <DescriptionItem
                          label={t('users.show.cosplayerBadge', 'Badge')}
                          value={data.cosplayerProfile.roleBadge || 'Cosplayer'}
                        />
                        <DescriptionItem
                          label={t('users.show.cosplayerSlug', 'Slug')}
                          value={`/${data.cosplayerProfile.slug}`}
                        />
                        <DescriptionItem
                          label={t('users.show.tagline')}
                          value={data.cosplayerProfile.tagline || '—'}
                        />
                        <DescriptionItem
                          label={t('users.show.location')}
                          value={
                            [
                              data.cosplayerProfile.locationLabel,
                              data.cosplayerProfile.workArea,
                            ]
                              .filter(Boolean)
                              .join(' • ') || '—'
                          }
                        />
                        <DescriptionItem
                          label={t('users.show.bodyStats')}
                          value={
                            [
                              data.cosplayerProfile.heightCm
                                ? `${data.cosplayerProfile.heightCm} cm`
                                : null,
                              data.cosplayerProfile.experienceYearsNum
                                ? t('users.show.experienceYears', {
                                    years:
                                      data.cosplayerProfile.experienceYearsNum,
                                  })
                                : null,
                            ]
                              .filter(Boolean)
                              .join(' • ') || '—'
                          }
                        />
                        <DescriptionItem
                          label={t('users.show.skills')}
                          className='sm:col-span-2 md:col-span-3'
                          value={
                            data.cosplayerProfile.skills?.length
                              ? data.cosplayerProfile.skills.join(', ')
                              : '—'
                          }
                        />
                        <DescriptionItem
                          label={t('users.show.specialties')}
                          className='sm:col-span-2 md:col-span-3'
                          value={
                            data.cosplayerProfile.specialties?.length
                              ? data.cosplayerProfile.specialties.join(', ')
                              : '—'
                          }
                        />
                        <DescriptionItem
                          label={t('users.show.awards')}
                          className='sm:col-span-2 md:col-span-3'
                          value={
                            data.cosplayerProfile.awardsBadges?.length
                              ? data.cosplayerProfile.awardsBadges.join(', ')
                              : '—'
                          }
                        />
                        <DescriptionItem
                          label={t('users.show.contact')}
                          value={
                            [
                              data.cosplayerProfile.contactEmail,
                              data.cosplayerProfile.contactPhone,
                            ]
                              .filter(Boolean)
                              .join(' • ') || '—'
                          }
                        />
                        <DescriptionItem label={t('users.show.socials')}>
                          <div className='flex flex-wrap gap-2 text-xs'>
                            {data.cosplayerProfile.facebookUrl && (
                              <a
                                href={data.cosplayerProfile.facebookUrl}
                                target='_blank'
                                rel='noreferrer'
                                className='text-primary hover:underline'
                              >
                                Facebook
                              </a>
                            )}
                            {data.cosplayerProfile.instagramUrl && (
                              <a
                                href={data.cosplayerProfile.instagramUrl}
                                target='_blank'
                                rel='noreferrer'
                                className='text-primary hover:underline'
                              >
                                Instagram
                              </a>
                            )}
                            {data.cosplayerProfile.tiktokUrl && (
                              <a
                                href={data.cosplayerProfile.tiktokUrl}
                                target='_blank'
                                rel='noreferrer'
                                className='text-primary hover:underline'
                              >
                                TikTok
                              </a>
                            )}
                            {data.cosplayerProfile.twitterUrl && (
                              <a
                                href={data.cosplayerProfile.twitterUrl}
                                target='_blank'
                                rel='noreferrer'
                                className='text-primary hover:underline'
                              >
                                X / Twitter
                              </a>
                            )}
                            {!data.cosplayerProfile.facebookUrl &&
                              !data.cosplayerProfile.instagramUrl &&
                              !data.cosplayerProfile.tiktokUrl &&
                              !data.cosplayerProfile.twitterUrl && (
                                <span>—</span>
                              )}
                          </div>
                        </DescriptionItem>
                        <DescriptionItem
                          label={t('users.show.bio')}
                          className='sm:col-span-2 md:col-span-3'
                          value={data.cosplayerProfile.bio || '—'}
                        />
                        <DescriptionItem
                          label={t('users.show.artisticBio')}
                          className='sm:col-span-2 md:col-span-3'
                          value={data.cosplayerProfile.artisticBio || '—'}
                        />
                        <DescriptionItem
                          label={t(
                            'users.show.cosplayerVerified',
                            'Cosplayer Verified'
                          )}
                          value={
                            data.cosplayerProfile.isVerified
                              ? t(
                                  'users.show.cosplayerVerifiedTrue',
                                  'Verified'
                                )
                              : t(
                                  'users.show.cosplayerVerifiedFalse',
                                  'Unverified'
                                )
                          }
                        />
                      </Descriptions>
                    </CardContent>
                  </Card>
                )}
              </div>
            </div>
          </TabsContent>

          <TabsContent value='posts'>
            <UserPostsPanel userId={id} />
          </TabsContent>

          <TabsContent value='characters'>
            <UserCharactersPanel userId={id} />
          </TabsContent>
        </Tabs>
      </Main>
    </>
  )
}
