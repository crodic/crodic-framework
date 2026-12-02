import { lazy, Suspense } from 'react'
import {
  createBrowserRouter,
  Navigate,
  RouterProvider,
  type RouteObject,
} from 'react-router'
import { SetupGuard } from '@/components/layout/setup-guard'
import Loader from '@/components/loader'
import { GeneralError } from '@/pages/errors/general-error'
import ProtectedRoutes from './protected-route'
import { RouteAuthorize } from './route-authorized'

const PageActivityLogOverview = lazy(() =>
  import('@/pages/activity-log').then((m) => ({
    default: m.PageActivityLogOverview,
  }))
)
const PageActivityLogShow = lazy(() => import('@/pages/activity-log/show'))
const PageAdminOverview = lazy(() =>
  import('@/pages/admins').then((m) => ({ default: m.PageAdminOverview }))
)
const PageAdminCreate = lazy(() =>
  import('@/pages/admins/create').then((m) => ({ default: m.PageAdminCreate }))
)
const PageAdminEdit = lazy(() =>
  import('@/pages/admins/edit').then((m) => ({ default: m.PageAdminEdit }))
)
const PageAdminShow = lazy(() =>
  import('@/pages/admins/show').then((m) => ({ default: m.PageAdminShow }))
)
const ForgotPassword = lazy(() =>
  import('@/pages/auth/forgot-password').then((m) => ({
    default: m.ForgotPassword,
  }))
)
const ResetPassword = lazy(() =>
  import('@/pages/auth/reset-password').then((m) => ({
    default: m.ResetPassword,
  }))
)
const SignIn = lazy(() =>
  import('@/pages/auth/sign-in').then((m) => ({ default: m.SignIn }))
)
const SignUp = lazy(() =>
  import('@/pages/auth/sign-up').then((m) => ({ default: m.SignUp }))
)
const TermsPage = lazy(() => import('@/pages/legal/terms'))
const PrivacyPage = lazy(() => import('@/pages/legal/privacy'))
const PageCmsPageOverview = lazy(() =>
  import('@/pages/cms-pages').then((m) => ({ default: m.PageCmsPageOverview }))
)
const PageCmsPageCreate = lazy(() =>
  import('@/pages/cms-pages/create').then((m) => ({
    default: m.PageCmsPageCreate,
  }))
)
const PageCmsPageEdit = lazy(() =>
  import('@/pages/cms-pages/edit').then((m) => ({ default: m.PageCmsPageEdit }))
)
const PageCmsPageShow = lazy(() =>
  import('@/pages/cms-pages/show').then((m) => ({ default: m.PageCmsPageShow }))
)
const Dashboard = lazy(() =>
  import('@/pages/dashboard').then((m) => ({ default: m.Dashboard }))
)
const PageEmailLogOverview = lazy(() =>
  import('@/pages/email-logs').then((m) => ({
    default: m.PageEmailLogOverview,
  }))
)
const PageCronJobsOverview = lazy(() =>
  import('@/pages/cron-jobs').then((m) => ({
    default: m.PageCronJobsOverview,
  }))
)
const PageEmailLogShow = lazy(() => import('@/pages/email-logs/show'))
const ForbiddenError = lazy(() =>
  import('@/pages/errors/forbidden').then((m) => ({
    default: m.ForbiddenError,
  }))
)
const MaintenanceError = lazy(() =>
  import('@/pages/errors/maintenance-error').then((m) => ({
    default: m.MaintenanceError,
  }))
)
const NotFoundError = lazy(() =>
  import('@/pages/errors/not-found-error').then((m) => ({
    default: m.NotFoundError,
  }))
)
const UnauthorizedError = lazy(() =>
  import('@/pages/errors/unauthorized-error').then((m) => ({
    default: m.UnauthorizedError,
  }))
)
const PageFileOverview = lazy(() =>
  import('@/pages/files').then((m) => ({ default: m.PageFileOverview }))
)
const PageHelpCenter = lazy(() =>
  import('@/pages/help-center').then((m) => ({ default: m.PageHelpCenter }))
)
const PageLocationOverview = lazy(() =>
  import('@/pages/locations').then((m) => ({
    default: m.PageLocationOverview,
  }))
)
const PagePermissionOverview = lazy(() =>
  import('@/pages/permissions').then((m) => ({
    default: m.PagePermissionOverview,
  }))
)
const PagePermissionEdit = lazy(() =>
  import('@/pages/permissions/edit').then((m) => ({
    default: m.PagePermissionEdit,
  }))
)
const PagePermissionShow = lazy(() => import('@/pages/permissions/show'))
const PageRoleOverview = lazy(() =>
  import('@/pages/roles').then((m) => ({ default: m.PageRoleOverview }))
)
const PageRoleCreate = lazy(() => import('@/pages/roles/create'))
const PageRoleEdit = lazy(() =>
  import('@/pages/roles/edit').then((m) => ({ default: m.PageRoleEdit }))
)
const PageRoleShow = lazy(() => import('@/pages/roles/show'))
const Settings = lazy(() =>
  import('@/pages/settings').then((m) => ({ default: m.Settings }))
)
const SettingsAccount = lazy(() =>
  import('@/pages/settings/account').then((m) => ({
    default: m.SettingsAccount,
  }))
)
const SettingsAppearance = lazy(() =>
  import('@/pages/settings/appearance').then((m) => ({
    default: m.SettingsAppearance,
  }))
)
const SettingsDisplay = lazy(() =>
  import('@/pages/settings/display').then((m) => ({
    default: m.SettingsDisplay,
  }))
)
const SettingsPassword = lazy(() =>
  import('@/pages/settings/password').then((m) => ({
    default: m.SettingsPassword,
  }))
)
const SettingsProfile = lazy(() =>
  import('@/pages/settings/profile').then((m) => ({
    default: m.SettingsProfile,
  }))
)
const SettingsSecurity = lazy(() =>
  import('@/pages/settings/security').then((m) => ({
    default: m.SettingsSecurity,
  }))
)
const SettingsWebsite = lazy(() =>
  import('@/pages/settings/website').then((m) => ({
    default: m.SettingsWebsite,
  }))
)
const PageSystemSetup = lazy(() =>
  import('@/pages/setup').then((m) => ({ default: m.PageSystemSetup }))
)
const PageUserOverview = lazy(() =>
  import('@/pages/users').then((m) => ({ default: m.PageUserOverview }))
)
const PageUserCreate = lazy(() =>
  import('@/pages/users/create').then((m) => ({ default: m.PageUserCreate }))
)
const PageUserEdit = lazy(() =>
  import('@/pages/users/edit').then((m) => ({ default: m.PageUserEdit }))
)
const PageUserShow = lazy(() =>
  import('@/pages/users/show').then((m) => ({ default: m.PageUserShow }))
)
const PageWhiteLabelOverview = lazy(() =>
  import('@/pages/white-labels').then((m) => ({
    default: m.PageWhiteLabelOverview,
  }))
)
const PageWhiteLabelCreate = lazy(() =>
  import('@/pages/white-labels/create').then((m) => ({
    default: m.PageWhiteLabelCreate,
  }))
)
const PageWhiteLabelEdit = lazy(() =>
  import('@/pages/white-labels/edit').then((m) => ({
    default: m.PageWhiteLabelEdit,
  }))
)
const PageWhiteLabelShow = lazy(() => import('@/pages/white-labels/show'))
const PageTagOverview = lazy(() =>
  import('@/pages/tags').then((m) => ({ default: m.PageTagOverview }))
)
const PageTagCreate = lazy(() =>
  import('@/pages/tags/create').then((m) => ({ default: m.PageTagCreate }))
)
const PageTagEdit = lazy(() =>
  import('@/pages/tags/edit').then((m) => ({ default: m.PageTagEdit }))
)
const PageTagShow = lazy(() =>
  import('@/pages/tags/show').then((m) => ({ default: m.PageTagShow }))
)
const PageTagEncyclopediaOverview = lazy(() =>
  import('@/pages/tag-encyclopedias').then((m) => ({
    default: m.PageTagEncyclopediaOverview,
  }))
)
const PageTagCategoriesOverview = lazy(() =>
  import('@/pages/tag-categories').then((m) => ({
    default: m.PageTagCategoriesOverview,
  }))
)
const PageSeriesOverview = lazy(() =>
  import('@/pages/series').then((m) => ({
    default: m.PageSeriesOverview,
  }))
)
const PageSeriesCreate = lazy(() =>
  import('@/pages/series/create').then((m) => ({
    default: m.PageSeriesCreate,
  }))
)
const PageSeriesEdit = lazy(() =>
  import('@/pages/series/edit').then((m) => ({
    default: m.PageSeriesEdit,
  }))
)
const PageSeriesShow = lazy(() =>
  import('@/pages/series/show').then((m) => ({
    default: m.PageSeriesShow,
  }))
)
const PageCharactersOverview = lazy(() =>
  import('@/pages/characters').then((m) => ({
    default: m.PageCharactersOverview,
  }))
)
const PageCharacterCreate = lazy(() =>
  import('@/pages/characters/create').then((m) => ({
    default: m.PageCharacterCreate,
  }))
)
const PageCharacterEdit = lazy(() =>
  import('@/pages/characters/edit').then((m) => ({
    default: m.PageCharacterEdit,
  }))
)
const PageCharacterShow = lazy(() =>
  import('@/pages/characters/show').then((m) => ({
    default: m.PageCharacterShow,
  }))
)
const PageContentReportsOverview = lazy(() =>
  import('@/pages/content-reports').then((m) => ({
    default: m.PageContentReportsOverview,
  }))
)
const PageCosplayerApplicationsOverview = lazy(() =>
  import('@/pages/cosplayer-applications').then((m) => ({
    default: m.PageCosplayerApplicationsOverview,
  }))
)
const PageEventsOverview = lazy(() =>
  import('@/pages/events').then((m) => ({
    default: m.PageEventsOverview,
  }))
)
const PageEventCreate = lazy(() =>
  import('@/pages/events/create').then((m) => ({
    default: m.PageEventCreate,
  }))
)
const PageEventEdit = lazy(() =>
  import('@/pages/events/edit').then((m) => ({
    default: m.PageEventEdit,
  }))
)
const PageEventShow = lazy(() =>
  import('@/pages/events/show').then((m) => ({
    default: m.PageEventShow,
  }))
)
const PageSpotlightBannersOverview = lazy(() =>
  import('@/pages/spotlight-banners').then((m) => ({
    default: m.PageSpotlightBannersOverview,
  }))
)
const PagePostsOverview = lazy(() =>
  import('@/pages/posts').then((m) => ({
    default: m.PagePostsOverview,
  }))
)
const PagePlatformSettings = lazy(() =>
  import('@/pages/platform-settings').then((m) => ({
    default: m.PagePlatformSettings,
  }))
)
const PageRankingSettings = lazy(() =>
  import('@/pages/ranking-settings').then((m) => ({
    default: m.PageRankingSettings,
  }))
)
const PageCosplayerLevels = lazy(() =>
  import('@/pages/cosplayer-levels').then((m) => ({
    default: m.PageCosplayerLevels,
  }))
)

const TagCategoryPage = lazy(() =>
  import('@/pages/resource-pages').then((m) => ({ default: m.TagCategoryPage }))
)
const SpotlightBannerPage = lazy(() =>
  import('@/pages/resource-pages').then((m) => ({
    default: m.SpotlightBannerPage,
  }))
)
const PostPage = lazy(() =>
  import('@/pages/resource-pages').then((m) => ({ default: m.PostPage }))
)
const ApplicationPage = lazy(() =>
  import('@/pages/resource-pages').then((m) => ({ default: m.ApplicationPage }))
)
const ReportPage = lazy(() =>
  import('@/pages/resource-pages').then((m) => ({ default: m.ReportPage }))
)
const CronLogPage = lazy(() =>
  import('@/pages/resource-pages').then((m) => ({ default: m.CronLogPage }))
)
const LocationPage = lazy(() =>
  import('@/pages/resource-pages').then((m) => ({ default: m.LocationPage }))
)

const FileRecordPage = lazy(() =>
  import('@/pages/files/task-page').then((m) => ({ default: m.FileRecordPage }))
)
const FileCreatePage = lazy(() =>
  import('@/pages/files/task-page').then((m) => ({ default: m.FileCreatePage }))
)
const appRoutes: RouteObject[] = [
  {
    path: '/sign-in',
    element: (
      <Suspense fallback={<Loader />}>
        <SignIn />
      </Suspense>
    ),
  },
  {
    path: '/sign-up',
    element: (
      <Suspense fallback={<Loader />}>
        <SignUp />
      </Suspense>
    ),
  },
  {
    path: '/forgot-password',
    element: (
      <Suspense fallback={<Loader />}>
        <ForgotPassword />
      </Suspense>
    ),
  },
  {
    path: '/reset-password',
    element: (
      <Suspense fallback={<Loader />}>
        <ResetPassword />
      </Suspense>
    ),
  },
  {
    path: '/terms',
    element: (
      <Suspense fallback={<Loader />}>
        <TermsPage />
      </Suspense>
    ),
  },
  {
    path: '/privacy',
    element: (
      <Suspense fallback={<Loader />}>
        <PrivacyPage />
      </Suspense>
    ),
  },
  {
    path: '/',
    element: <ProtectedRoutes />,
    errorElement: <GeneralError />,
    children: [
      {
        index: true,
        element: (
          <RouteAuthorize isAnyPermission>
            <Dashboard />
          </RouteAuthorize>
        ),
      },
      {
        path: '/files/folders/create',
        element: (
          <RouteAuthorize action='create' subject='FILE'>
            <FileCreatePage kind='folder' />
          </RouteAuthorize>
        ),
      },
      {
        path: '/files/folders/edit',
        element: (
          <RouteAuthorize action='update' subject='FILE'>
            <FileCreatePage kind='rename-folder' />
          </RouteAuthorize>
        ),
      },
      {
        path: '/files/:id/show',
        element: (
          <RouteAuthorize action='read' subject='FILE'>
            <FileRecordPage />
          </RouteAuthorize>
        ),
      },
      {
        path: '/files/:id/edit',
        element: (
          <RouteAuthorize action='update' subject='FILE'>
            <FileRecordPage edit />
          </RouteAuthorize>
        ),
      },
      {
        path: '/tag-categories/create',
        element: (
          <RouteAuthorize action='create' subject='TAG'>
            <TagCategoryPage create />
          </RouteAuthorize>
        ),
      },
      {
        path: '/tag-categories/:id/edit',
        element: (
          <RouteAuthorize action='update' subject='TAG'>
            <TagCategoryPage />
          </RouteAuthorize>
        ),
      },
      {
        path: '/spotlight-banners/create',
        element: (
          <RouteAuthorize action='create' subject='SPOTLIGHT'>
            <SpotlightBannerPage create />
          </RouteAuthorize>
        ),
      },
      {
        path: '/spotlight-banners/:id/edit',
        element: (
          <RouteAuthorize action='update' subject='SPOTLIGHT'>
            <SpotlightBannerPage />
          </RouteAuthorize>
        ),
      },
      {
        path: '/posts/:id/show',
        element: (
          <RouteAuthorize action='read' subject='POST'>
            <PostPage />
          </RouteAuthorize>
        ),
      },
      {
        path: '/posts/:id/edit',
        element: (
          <RouteAuthorize action='update' subject='POST'>
            <PostPage edit />
          </RouteAuthorize>
        ),
      },
      {
        path: '/cosplayer-applications/:id/show',
        element: (
          <RouteAuthorize action='update' subject='USER'>
            <ApplicationPage />
          </RouteAuthorize>
        ),
      },
      {
        path: '/content-reports/:id/show',
        element: (
          <RouteAuthorize action='update' subject='CONTENT_REPORT'>
            <ReportPage />
          </RouteAuthorize>
        ),
      },
      {
        path: '/cron-jobs/logs/:id/show',
        element: (
          <RouteAuthorize action='read' subject='CRON_JOB'>
            <CronLogPage />
          </RouteAuthorize>
        ),
      },
      {
        path: '/locations/countries/create',
        element: (
          <RouteAuthorize action='create' subject='LOCATION'>
            <LocationPage kind='countries' create />
          </RouteAuthorize>
        ),
      },
      {
        path: '/locations/countries/:id/edit',
        element: (
          <RouteAuthorize action='update' subject='LOCATION'>
            <LocationPage kind='countries' />
          </RouteAuthorize>
        ),
      },
      {
        path: '/locations/states/create',
        element: (
          <RouteAuthorize action='create' subject='LOCATION'>
            <LocationPage kind='states' create />
          </RouteAuthorize>
        ),
      },
      {
        path: '/locations/states/:id/edit',
        element: (
          <RouteAuthorize action='update' subject='LOCATION'>
            <LocationPage kind='states' />
          </RouteAuthorize>
        ),
      },
      {
        path: '/locations/cities/create',
        element: (
          <RouteAuthorize action='create' subject='LOCATION'>
            <LocationPage kind='cities' create />
          </RouteAuthorize>
        ),
      },
      {
        path: '/locations/cities/:id/edit',
        element: (
          <RouteAuthorize action='update' subject='LOCATION'>
            <LocationPage kind='cities' />
          </RouteAuthorize>
        ),
      },
      {
        path: '/locations/regions/create',
        element: (
          <RouteAuthorize action='create' subject='LOCATION'>
            <LocationPage kind='regions' create />
          </RouteAuthorize>
        ),
      },
      {
        path: '/locations/regions/:id/edit',
        element: (
          <RouteAuthorize action='update' subject='LOCATION'>
            <LocationPage kind='regions' />
          </RouteAuthorize>
        ),
      },
      {
        path: '/admins',
        children: [
          {
            index: true,
            element: (
              <RouteAuthorize action='read' subject='ADMIN'>
                <PageAdminOverview />
              </RouteAuthorize>
            ),
          },
          {
            path: 'create',
            element: (
              <RouteAuthorize action='create' subject='ADMIN'>
                <PageAdminCreate />
              </RouteAuthorize>
            ),
          },
          {
            path: ':id/edit',
            element: (
              <RouteAuthorize action='update' subject='ADMIN'>
                <PageAdminEdit />
              </RouteAuthorize>
            ),
          },
          {
            path: ':id/show',
            element: (
              <RouteAuthorize action='read' subject='ADMIN'>
                <PageAdminShow />
              </RouteAuthorize>
            ),
          },
        ],
      },
      {
        path: '/permissions',
        children: [
          {
            index: true,
            element: (
              <RouteAuthorize action='read' subject='ROLE'>
                <PagePermissionOverview />
              </RouteAuthorize>
            ),
          },
          {
            path: ':id/show',
            element: (
              <RouteAuthorize action='read' subject='ROLE'>
                <PagePermissionShow />
              </RouteAuthorize>
            ),
          },
          {
            path: ':id/edit',
            element: (
              <RouteAuthorize action='update' subject='ROLE'>
                <PagePermissionEdit />
              </RouteAuthorize>
            ),
          },
        ],
      },
      {
        path: '/roles',
        children: [
          {
            index: true,
            element: (
              <RouteAuthorize action='read' subject='ROLE'>
                <PageRoleOverview />
              </RouteAuthorize>
            ),
          },
          {
            path: ':id/show',
            element: (
              <RouteAuthorize action='read' subject='ROLE'>
                <PageRoleShow />
              </RouteAuthorize>
            ),
          },
          {
            path: 'create',
            element: (
              <RouteAuthorize action='create' subject='ROLE'>
                <PageRoleCreate />
              </RouteAuthorize>
            ),
          },
          {
            path: ':id/edit',
            element: (
              <RouteAuthorize action='update' subject='ROLE'>
                <PageRoleEdit />
              </RouteAuthorize>
            ),
          },
        ],
      },
      {
        path: '/settings',
        element: <Settings />,
        children: [
          {
            index: true,
            element: (
              <RouteAuthorize isAnyPermission>
                <SettingsProfile />
              </RouteAuthorize>
            ),
          },
          {
            path: 'account',
            element: (
              <RouteAuthorize isAnyPermission>
                <SettingsAccount />
              </RouteAuthorize>
            ),
          },
          {
            path: 'password',
            element: (
              <RouteAuthorize isAnyPermission>
                <SettingsPassword />
              </RouteAuthorize>
            ),
          },
          {
            path: 'security',
            element: (
              <RouteAuthorize isAnyPermission>
                <SettingsSecurity />
              </RouteAuthorize>
            ),
          },
          {
            path: 'appearance',
            element: (
              <RouteAuthorize isAnyPermission>
                <SettingsAppearance />
              </RouteAuthorize>
            ),
          },
          {
            path: 'display',
            element: (
              <RouteAuthorize isAnyPermission>
                <SettingsDisplay />
              </RouteAuthorize>
            ),
          },
        ],
      },
      {
        path: '/website-settings',
        element: (
          <RouteAuthorize isAnyPermission>
            <SettingsWebsite />
          </RouteAuthorize>
        ),
      },
      {
        path: '/cms-pages',
        children: [
          {
            index: true,
            element: (
              <RouteAuthorize action='read' subject='PAGE'>
                <PageCmsPageOverview />
              </RouteAuthorize>
            ),
          },
          {
            path: 'create',
            element: (
              <RouteAuthorize action='create' subject='PAGE'>
                <PageCmsPageCreate />
              </RouteAuthorize>
            ),
          },
          {
            path: ':id/edit',
            element: (
              <RouteAuthorize action='update' subject='PAGE'>
                <PageCmsPageEdit />
              </RouteAuthorize>
            ),
          },
          {
            path: ':id/show',
            element: (
              <RouteAuthorize action='read' subject='PAGE'>
                <PageCmsPageShow />
              </RouteAuthorize>
            ),
          },
        ],
      },
      {
        path: '/series',
        children: [
          {
            index: true,
            element: (
              <RouteAuthorize action='read' subject='TAG'>
                <PageSeriesOverview />
              </RouteAuthorize>
            ),
          },
          {
            path: 'create',
            element: (
              <RouteAuthorize action='create' subject='TAG'>
                <PageSeriesCreate />
              </RouteAuthorize>
            ),
          },
          {
            path: ':id/edit',
            element: (
              <RouteAuthorize action='update' subject='TAG'>
                <PageSeriesEdit />
              </RouteAuthorize>
            ),
          },
          {
            path: ':id/show',
            element: (
              <RouteAuthorize action='read' subject='TAG'>
                <PageSeriesShow />
              </RouteAuthorize>
            ),
          },
        ],
      },
      {
        path: '/characters',
        children: [
          {
            index: true,
            element: (
              <RouteAuthorize action='read' subject='TAG'>
                <PageCharactersOverview />
              </RouteAuthorize>
            ),
          },
          {
            path: 'create',
            element: (
              <RouteAuthorize action='create' subject='TAG'>
                <PageCharacterCreate />
              </RouteAuthorize>
            ),
          },
          {
            path: ':id/edit',
            element: (
              <RouteAuthorize action='update' subject='TAG'>
                <PageCharacterEdit />
              </RouteAuthorize>
            ),
          },
          {
            path: ':id/show',
            element: (
              <RouteAuthorize action='read' subject='TAG'>
                <PageCharacterShow />
              </RouteAuthorize>
            ),
          },
        ],
      },
      {
        path: '/tags',
        children: [
          {
            index: true,
            element: (
              <RouteAuthorize action='read' subject='TAG'>
                <PageTagOverview />
              </RouteAuthorize>
            ),
          },
          {
            path: 'create',
            element: (
              <RouteAuthorize action='create' subject='TAG'>
                <PageTagCreate />
              </RouteAuthorize>
            ),
          },
          {
            path: ':id/edit',
            element: (
              <RouteAuthorize action='update' subject='TAG'>
                <PageTagEdit />
              </RouteAuthorize>
            ),
          },
          {
            path: ':id/show',
            element: (
              <RouteAuthorize action='read' subject='TAG'>
                <PageTagShow />
              </RouteAuthorize>
            ),
          },
        ],
      },
      {
        path: '/tag-categories',
        element: (
          <RouteAuthorize action='read' subject='TAG'>
            <PageTagCategoriesOverview />
          </RouteAuthorize>
        ),
      },
      {
        path: '/tag-encyclopedias',
        element: (
          <RouteAuthorize action='read' subject='TAG_ENCYCLOPEDIA'>
            <PageTagEncyclopediaOverview />
          </RouteAuthorize>
        ),
      },
      {
        path: '/white-labels',
        children: [
          {
            index: true,
            element: (
              <RouteAuthorize action='read' subject='WHITE_LABEL'>
                <PageWhiteLabelOverview />
              </RouteAuthorize>
            ),
          },
          {
            path: 'create',
            element: (
              <RouteAuthorize action='create' subject='WHITE_LABEL'>
                <PageWhiteLabelCreate />
              </RouteAuthorize>
            ),
          },
          {
            path: ':id/edit',
            element: (
              <RouteAuthorize action='update' subject='WHITE_LABEL'>
                <PageWhiteLabelEdit />
              </RouteAuthorize>
            ),
          },
          {
            path: ':id/show',
            element: (
              <RouteAuthorize action='read' subject='WHITE_LABEL'>
                <PageWhiteLabelShow />
              </RouteAuthorize>
            ),
          },
        ],
      },
      {
        path: '/files',
        element: (
          <RouteAuthorize action='read' subject='FILE'>
            <PageFileOverview />
          </RouteAuthorize>
        ),
      },
      {
        path: '/locations',
        element: (
          <RouteAuthorize action='read' subject='LOCATION'>
            <PageLocationOverview />
          </RouteAuthorize>
        ),
      },
      {
        path: '/users',
        children: [
          {
            index: true,
            element: (
              <RouteAuthorize action='read' subject='USER'>
                <PageUserOverview />
              </RouteAuthorize>
            ),
          },
          {
            path: 'create',
            element: (
              <RouteAuthorize action='create' subject='USER'>
                <PageUserCreate />
              </RouteAuthorize>
            ),
          },
          {
            path: ':id/edit',
            element: (
              <RouteAuthorize action='update' subject='USER'>
                <PageUserEdit />
              </RouteAuthorize>
            ),
          },
          {
            path: ':id/show',
            element: (
              <RouteAuthorize action='read' subject='USER'>
                <PageUserShow />
              </RouteAuthorize>
            ),
          },
        ],
      },
      {
        path: '/cosplayer-applications',
        element: (
          <RouteAuthorize action='read' subject='USER'>
            <PageCosplayerApplicationsOverview />
          </RouteAuthorize>
        ),
      },
      {
        path: '/content-reports',
        element: (
          <RouteAuthorize action='read' subject='CONTENT_REPORT'>
            <PageContentReportsOverview />
          </RouteAuthorize>
        ),
      },
      {
        path: '/events',
        children: [
          {
            index: true,
            element: (
              <RouteAuthorize action='read' subject='EVENT'>
                <PageEventsOverview />
              </RouteAuthorize>
            ),
          },
          {
            path: 'create',
            element: (
              <RouteAuthorize action='create' subject='EVENT'>
                <PageEventCreate />
              </RouteAuthorize>
            ),
          },
          {
            path: ':id/edit',
            element: (
              <RouteAuthorize action='update' subject='EVENT'>
                <PageEventEdit />
              </RouteAuthorize>
            ),
          },
          {
            path: ':id/show',
            element: (
              <RouteAuthorize action='read' subject='EVENT'>
                <PageEventShow />
              </RouteAuthorize>
            ),
          },
        ],
      },
      {
        path: '/spotlight-banners',
        element: (
          <RouteAuthorize action='read' subject='SPOTLIGHT'>
            <PageSpotlightBannersOverview />
          </RouteAuthorize>
        ),
      },
      {
        path: '/posts',
        element: (
          <RouteAuthorize action='read' subject='POST'>
            <PagePostsOverview />
          </RouteAuthorize>
        ),
      },
      {
        path: '/platform-settings',
        element: (
          <RouteAuthorize action='read' subject='SETTING'>
            <PagePlatformSettings />
          </RouteAuthorize>
        ),
      },
      {
        path: '/ranking-settings',
        element: (
          <RouteAuthorize action='read' subject='RANKING'>
            <PageRankingSettings />
          </RouteAuthorize>
        ),
      },
      {
        path: '/cosplayer-levels',
        element: (
          <RouteAuthorize action='read' subject='USER'>
            <PageCosplayerLevels />
          </RouteAuthorize>
        ),
      },
      {
        path: 'logs',
        children: [
          {
            index: true,
            element: (
              <RouteAuthorize action='read' subject='LOG'>
                <PageActivityLogOverview />
              </RouteAuthorize>
            ),
          },
          {
            path: ':id/show',
            element: (
              <RouteAuthorize action='read' subject='LOG'>
                <PageActivityLogShow />
              </RouteAuthorize>
            ),
          },
        ],
      },

      {
        path: 'email-logs',
        children: [
          {
            index: true,
            element: (
              <RouteAuthorize action='read' subject='EMAIL_LOG'>
                <PageEmailLogOverview />
              </RouteAuthorize>
            ),
          },
          {
            path: ':id/show',
            element: (
              <RouteAuthorize action='read' subject='EMAIL_LOG'>
                <PageEmailLogShow />
              </RouteAuthorize>
            ),
          },
        ],
      },

      {
        path: 'cron-jobs',
        children: [
          {
            index: true,
            element: (
              <RouteAuthorize action='read' subject='CRON_JOB'>
                <PageCronJobsOverview />
              </RouteAuthorize>
            ),
          },
        ],
      },

      {
        path: '/errors',
        children: [
          {
            path: 'not-found',
            element: <NotFoundError />,
          },
          {
            path: 'internal-server-error',
            element: <GeneralError />,
          },
          {
            path: 'unauthorized',
            element: <UnauthorizedError />,
          },
          {
            path: 'forbidden',
            element: <ForbiddenError />,
          },
          {
            path: 'maintenance-error',
            element: <MaintenanceError />,
          },
        ],
      },
      {
        path: 'help-center',
        element: <PageHelpCenter />,
      },
      ...(import.meta.env.DEV
        ? [
            {
              path: 'dev',
              lazy: async () => ({
                Component: (await import('@/pages/dev')).PageDevPlayground,
              }),
            },
            {
              path: 'dev/form-examples',
              element: <Navigate to='/dev?tab=forms' replace />,
            },
            {
              path: 'dev/ui-preview',
              element: <Navigate to='/dev?tab=table' replace />,
            },
          ]
        : []),
      {
        path: '*',
        element: <NotFoundError />,
      },
    ],
  },
  {
    path: '*',
    element: <NotFoundError />,
  },
]

const routes: RouteObject[] = [
  {
    element: <SetupGuard />,
    children: [
      {
        path: '/setup',
        element: (
          <Suspense fallback={<Loader />}>
            <PageSystemSetup />
          </Suspense>
        ),
      },
      ...appRoutes,
    ],
  },
]

const router = createBrowserRouter(routes)

const AppRouter = () => {
  return <RouterProvider router={router} />
}

export default AppRouter
