# Authentication Architecture & Developer Guide

> **English** | [Tiếng Việt](../vi/AUTH.md)
>
> **Enterprise-Grade Authentication & Session Lifecycle** across the Monorepo (`apps/api`, `apps/client`, `apps/web`), featuring Refresh Token Rotation (RTR), Single-Flight Concurrency Control, Zero-Trick Route Protection, and Resilient Error Handling.

---

## 1. Architecture Overview

This monorepo implements a decoupled, highly secure authentication architecture designed for modern fullstack applications:

1. **Backend (`apps/api`)**: NestJS REST API with PostgreSQL session persistence, TypeORM, Redis caching, and Passport JWT strategies supporting dual personas (`user` and `admin`).
2. **Web Client (`apps/client`)**: Next.js App Router website using HTTP-only cookies, edge middleware for proactive token refreshes, folder-based layout guards, and single-flight client interceptors.
3. **Admin Portal (`apps/web`)**: Vite + React SPA using in-memory state with localStorage hydration, CASL permissions matrix, and single-flight Axios interceptors.

```mermaid
flowchart TD
    subgraph Clients["Frontend Applications"]
        ClientApp["Next.js Client (apps/client)<br/>HTTP-Only Cookies"]
        WebAdmin["Admin Portal (apps/web)<br/>Zustand Store + Axios"]
    end

    subgraph ClientInternal["Next.js Route Pipeline"]
        EdgeProxy["Edge Middleware (proxy.ts)<br/>i18n + Proactive Refresh"]
        RouteGuards["Folder Layout Guards<br/>(protected) & auth/(forms)"]
        TokenRoute["Route Handler (/api/auth/tokens)<br/>Cookie Bridge"]
    end

    subgraph BackendAPI["NestJS Backend API (apps/api)"]
        UserAuthController["UserAuthController<br/>/api/v1/user/auth/*"]
        AdminAuthController["AdminAuthController<br/>/api/v1/admin/auth/*"]
        AuthService["AuthService / AuthSessionService<br/>Token Generation & Rotation"]
        Guards["Guards: @ApiAuth, @ApiAuthOptional"]
    end

    subgraph Storage["Persistence & Cache"]
        PostgresDB[("PostgreSQL<br/>user_sessions / admin_sessions")]
        RedisCache[("Redis Cache<br/>Session Invalidation Cache")]
    end

    ClientApp --> EdgeProxy
    EdgeProxy --> RouteGuards
    ClientApp <--> TokenRoute
    TokenRoute -.->|Read/Write Cookies| ClientApp

    RouteGuards -->|API Requests with Bearer| UserAuthController
    WebAdmin -->|API Requests with Bearer| AdminAuthController
    EdgeProxy -.->|Server Refresh| UserAuthController

    UserAuthController --> AuthService
    AdminAuthController --> AuthService
    AuthService <--> PostgresDB
    AuthService <--> RedisCache
```

---

## 2. Core Architectural Principles (No Tricks)

The authentication architecture adheres strictly to clean software engineering and monorepo standards:

1. **No URL Parameter Hacks**: No query flags such as `?force=true` or synthetic request headers like `x-auth-force-login: 1` are used to control auth flows.
2. **Clear Separation of Concerns**:
   - **Middleware (`proxy.ts`)**: Handles internationalization routing (`next-intl`), path forwarding (`x-pathname`), and proactive token renewal. Middleware does **not** maintain hardcoded lists of protected routes or perform guest redirects.
   - **Server Component Layouts**: Route protection lives where the routes live. `(protected)/layout.tsx` guards private areas, while `auth/(forms)/layout.tsx` handles guest redirection for sign-in/sign-up forms.
3. **Single-Flight Concurrency Control**: When multiple asynchronous HTTP requests receive a `401 Unauthorized` concurrently, they are de-duplicated into a single token refresh request to prevent Refresh Token Rotation race conditions.
4. **Resilient Network Handling**: A distinction is made between explicit authorization failures (`401` / `400`) and transient infrastructure failures (`500`, `502`, `503`, `ECONNREFUSED`, timeout). Users are **never** logged out or have their cookies deleted due to temporary network blips.
5. **Strict Internationalization (i18n)**: No user-facing text strings or error notifications are hardcoded. All error states, redirect alerts, and buttons use translation keys from `next-intl` (`apps/client`) and `react-i18next` (`apps/web`).

---

## 3. Backend Layer (`apps/api`)

### 3.1. Token Specification & Rotation (RTR)

- **Access Token**: Short-lived JWT (typically 15 minutes) signed with persona-specific secrets (`auth.userSecret` / `auth.secret`).
- **Refresh Token**: Long-lived JWT (e.g., 7 days) paired with a persistent session record in PostgreSQL (`UserSessionEntity` / `AdminSessionEntity`).
- **Refresh Token Rotation (RTR)**: Each refresh request issues a new access token **and** rotates the refresh token. The previous refresh token's hash is invalidated. Re-using an old refresh token is detected and immediately revokes the session.

### 3.2. Endpoint Guards & Logout

- `@ApiPublic()`: Bypasses authentication guards for endpoints like login, register, and refresh.
- `@ApiAuth()`: Enforces a valid Access Token via Passport JWT strategy.
- `@ApiAuthOptional({ statusCode: 204 })`: Optional authentication guard used for **Logout** endpoints (`user-auth.controller.ts` & `admin-auth.controller.ts`).
  - Allows session revocation and cookie cleanup even if the client's access token is already expired.
  - Returns `204 No Content` cleanly without throwing unhandled `401 Unauthorized` exceptions during logout.

### 3.3. DTO Validation Contracts

- **Refresh Request**:
  ```typescript
  export class RefreshReqDto {
    @TokenField()
    refreshToken!: string;
  }
  ```
  Both frontend clients send `{ refreshToken: string }` matching this DTO contract.

### 3.4. Identity vs Credentials Separation

The authentication architecture cleanly separates identities from credentials:

1. **User Identity Profiles (`users`, `admin_users`)**:
   - Holds domain profile data (name, email, avatar, active state, order relations, audit logs).
   - Preserves business data integrity through **Soft Delete** (`deleted_at: Date | null`).
   - Uses a **Partial Unique Index** on PostgreSQL:
     ```typescript
     @Index('UQ_user_email', { where: '"deleted_at" IS NULL', unique: true })
     email!: string;
     ```
     This enforces email uniqueness exclusively among active accounts, allowing account re-creation with the same email after soft deletion.

2. **Auth Providers & Credentials (`user_accounts`, `admin_accounts`)**:
   - Holds authentication methods (`provider`: `LOCAL`, `GOOGLE`, `FACEBOOK`, `APPLE`...) and hashed passwords.
   - Provider Account ID (`providerAccountId`):
     - For `LOCAL`: matches the email (`user@example.com`).
     - For OAuth (`GOOGLE`,...): matches the 3rd-party subject ID (e.g., numeric string `"1093847291823"`).
   - Unique constraints: `@Index(['provider', 'providerAccountId'], { unique: true })` and `@Index(['userId', 'provider'], { unique: true })`.

3. **Active Sessions (`user_sessions`, `admin_sessions`)**:
   - Persists live session state, Refresh Token hash, client metadata (`userAgent`, `ipAddress`), and expiration timestamps.

### 3.5. Soft Delete & Account Recreation Lifecycle

When a user or admin account is deleted:

```mermaid
flowchart TD
    RemoveAction["Invoke remove(id)"] --> FindUser["Query User/Admin by ID"]
    FindUser --> DBTransaction["Execute Database Transaction"]

    subgraph TransactionScope["Single Atomic Transaction"]
        HardDelAccounts["Hard Delete: Purge user_accounts records<br/>(accountRepo.delete({ userId }))"]
        HardDelSessions["Hard Delete: Purge user_sessions records<br/>(sessionRepo.delete({ userId }))"]
        SoftDelUser["Soft Delete: Mark deleted_at on users<br/>(userRepo.softRemove(user))"]
        HardDelAccounts --> HardDelSessions --> SoftDelUser
    end

    DBTransaction --> TransactionScope
    TransactionScope --> RecreateReady["Ready for clean account recreation"]
```

1. **On Delete (`remove(id)`)**:
   - **Hard Delete credentials & sessions**: Physically purges rows in `*_accounts` and `*_sessions` belonging to the user. This guarantees security (immediate session revocation, old password hashes are deleted) and frees up database Unique constraints `(provider, providerAccountId)`.
   - **Soft Delete profile**: Stamps `deleted_at` on `users`/`admin_users`, ensuring linked orders, audit logs, and history remain intact.
2. **On Re-creation (`create` / `signUp`)**:
   - A new `users` row is created with a new ID without colliding with previous accounts thanks to the Partial Unique Index.
   - A defensive cleanup step `accountRepo.delete({ provider: LOCAL, providerAccountId: email })` guarantees any legacy orphaned local account record is purged before persisting the new credentials.
3. **On Social Login (OAuth)**:
   - In `signInOrRegisterSocialUser`, if a legacy `user_accounts` row points to a previously soft-deleted `userId`, the orphaned record is cleanly purged and a fresh user profile is auto-provisioned.

---

## 4. Next.js Client Layer (`apps/client`)

### 4.1. Cookie & Token Bridge

To defend against XSS, credentials are stored in `httpOnly`, `sameSite: "lax"`, and `secure` cookies on the web client domain:

- `accessToken`
- `refreshToken`

Because JavaScript running in the browser cannot access `httpOnly` cookies directly, lightweight BFF route handlers act as a secure token bridge without exposing the refresh token:

- `GET /api/auth/tokens`: Returns `{ accessToken }` only (Zero-Trust: `refreshToken` is never leaked to browser JS).
- `POST /api/auth/tokens`: Writes initial cookies upon login/OAuth callback.
- `POST /api/auth/refresh`: BFF route that reads `refreshToken` from httpOnly cookie, refreshes tokens with the NestJS API, rotates cookies, and returns the new `{ accessToken }`.
- `POST /api/auth/logout`: Revokes session in NestJS backend and clears both cookies upon session termination.

### 4.2. Single-Flight Token Refresh (`apps/client/src/lib/http.ts`)

To prevent concurrent API requests from triggering multiple refresh requests (which would break Refresh Token Rotation), `http.ts` implements the **Single-Flight Promise Deduplication Pattern** talking directly to the BFF `/api/auth/refresh` route:

```typescript
let refreshTokenPromise: Promise<string | null> | null = null;

export async function refreshClientToken(): Promise<string | null> {
  if (refreshTokenPromise) {
    return refreshTokenPromise;
  }

  refreshTokenPromise = (async () => {
    try {
      const res = await xior.post<{ accessToken?: string }>(
        "/api/auth/refresh",
        {},
        { credentials: "same-origin" },
      );

      const newAccessToken = res.data?.accessToken;
      if (!newAccessToken) return null;

      http.defaults.headers.Authorization = `Bearer ${newAccessToken}`;
      return newAccessToken;
    } catch {
      // Handles auth failure: logout and redirect to login
      return null;
    } finally {
      refreshTokenPromise = null;
    }
  })();

  return refreshTokenPromise;
}
```

- When 5 parallel queries receive `401`, only the first one triggers `/api/auth/refresh`.
- The remaining 4 queries await the identical `refreshTokenPromise`.
- The browser JavaScript never touches, receives, or transmits the raw `refreshToken`.
- Zero module-level caches, zero custom window events, and zero timestamp heuristics.

### 4.3. Edge Middleware (`apps/client/src/proxy.ts`)

The Next.js middleware is responsible for:

1. Routing internationalization via `createMiddleware(routing)`.
2. Forwarding `x-pathname` and `x-middleware-*` headers.
3. Proactively refreshing tokens when an authenticated user's access token is within 1 minute of expiration.

#### Error Resilience:

- When a refresh returns `401` or `400` (session expired/invalid):
  - Clears `accessToken` and `refreshToken` cookies.
  - If the user was already on a public route (`/`) or an auth route (`/auth/login`), no redirect occurs; the page is simply served in guest state.
  - If the user was on a protected route, redirects to `/${locale}/auth/login?code=session_expired&from=${pathname}`.
- When an API network error occurs (backend offline, timeout, 502/503):
  - Cookies are **not** wiped. The request is allowed to continue so users are not kicked out due to temporary hiccups.

### 4.4. Route Protection Hierarchy

| Route Pattern               | Responsible Component | Behavior                                                                                                                                                         |
| :-------------------------- | :-------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `[locale]/(protected)/*`    | `ProtectedLayout`     | If no valid session, redirects to `/${locale}/auth/login?code=unauthorized&from=${pathname}`.                                                                    |
| `[locale]/auth/(forms)/*`   | `AuthLayout`          | Guest guard. If `refreshToken` is present and not expired (`exp * 1000 > Date.now()`), redirects to `/${locale}/profile`. Otherwise, renders login form cleanly. |
| `[locale]/(public)/*` & `/` | Open                  | Accessible to all users.                                                                                                                                         |

### 4.5. Standardized Error Codes (`AUTH_CODE`)

Defined in `apps/client/src/constants/auth.ts`:

- `session_expired`: Session expired or invalid refresh token.
- `unauthorized`: Authentication required for protected route.
- `invalid_token`: Corrupted JWT payload.

The login form renders these codes through localized notifications (`useTranslations("Auth.login")`) without hardcoded strings.

---

## 5. Admin Portal Layer (`apps/web`)

### 5.1. Session Management

- Built on **Zustand** (`useAuthStore`) with localStorage persistence for `meta.accessToken` and `meta.refreshToken`.
- Request interceptor synchronously sets `Authorization: Bearer ${accessToken}` from store state.

### 5.2. Single-Flight Refresh (`apps/web/src/lib/http.ts`)

- Implements `refreshAdminToken()` using shared `refreshTokenPromise`.
- On 401 response, requests are queued while token rotation executes.
- Upon completion, failed requests are automatically retried with the renewed Bearer token.

### 5.3. Error Boundary & Offline Handling

- When API connectivity is severed during permission loading, `ProtectedRoutes` displays `<ServerOffline />` (located in `pages/errors/server-offline.tsx`).
- Offers **Retry** (calls `refetch()` without wiping state) and **Sign Out** (resets session and navigates to `/sign-in`).
- 100% compliant with `react-i18next` localization.

### 5.4. Permission & Role Matrix Core (`pages/roles/`)

- **Domain Helpers (`permission-matrix.helper.ts`)**:
  - `parsePermissionKey(key)`: Formats and parses `action:subject` permission strings.
  - `getPermissionAction(key)`: Extracts CASL action verb.
  - `formatSubjectLabel(subject)`: Generates Title Case subject names (e.g., `admin_user` -> `Admin User`).
  - `isSuperAdminPermissions(permissions)`: Evaluates full administrative access (`manage:all`).
  - `groupPermissions(permissions)`: Groups capabilities by functional domain.
  - `validateAssignablePermissionIds(selected, assignable)`: Validates form submission payloads.
- **Matrix Hook (`use-permission-matrix.ts`)**:
  - Centralizes search filtering, permission grouping, assignable capability gating, and indeterminate parent checkbox toggling.
  - Used in `RolePermissionsField` (reduced from 320 to ~170 LOC) and `PageRoleShow`.

---

## 6. Account Restoration Architecture

The framework provides a two-tiered account restoration architecture (Admin Portal & Client Self-Service) adhering strictly to **Zero-Trust Security** and data integrity:

### 6.1. Soft Delete & Credential Lifecycle

- **PostgreSQL Partial Unique Index**: `users` and `admin_users` enforce email uniqueness via `@Index('UQ_user_email', { where: '"deleted_at" IS NULL', unique: true })`.
- **Account Deletion Protocol**: Calling `remove` performs `softRemove` on the user entity (recording `deleted_at`), completely purges local credentials (`user_accounts` / `admin_accounts`), and revokes all active session tokens (`sessions`). This frees the email constraint while preventing unauthorized access via old passwords.

### 6.2. Tier 1: Administrator Restoration via Admin Portal (`apps/web`)

- **Unified Single Table & Toolbar Filter**: Admins (`/admins`) and Users (`/users`) views display both active and deleted accounts within a single unified table (API listing queries with `withDeleted()`). Users can filter by the **Status** column (`Active` / `Deleted`) directly in the `DataTableToolbar` via query parameter `status=active|deleted`.
- **Restoration Action**: For soft-deleted records, a Restore action button (with confirmation dialog) calls:
  - `POST /api/v1/admin-users/:id/restore` (requires `Update:Admin` permission)
  - `POST /api/v1/users/:id/restore` (requires `Update:User` permission)
- **Conflict Prevention**: The backend verifies no active account has claimed the email address prior to clearing `deleted_at`, then automatically dispatches an account activation / credential setup email.

### 6.3. Tier 2: End-User Self-Service Restoration (`apps/client`)

- **Detection on Login**: When an end-user attempts to sign in with an email belonging to a soft-deleted record, `UserAuthService.signIn` detects it and responds with `errorCode: 'ACCOUNT_DELETED'` and `canRestore: true`.
- **Restoration Request**: `login-form.tsx` displays an Alert prompt with a **Restore Account** action. Clicking it invokes `POST /api/v1/user/auth/restore-request` which generates a time-limited signed recovery token and queues a branded email (`user-email-restore.hbs`).
- **New Password & Reactivation**: Clicking the link opens `apps/client/src/app/[locale]/auth/(forms)/restore/` (`/auth/restore?token=...`). Submitting a valid new password via `POST /api/v1/user/auth/restore`:
  1. Atomically verifies and consumes the recovery token from Redis.
  2. Restores `deleted_at = null`.
  3. Encrypts and writes the new credentials to `user_accounts`.
  4. Revokes stale sessions and redirects to the login screen with a success alert.

---

## 7. Verification & Health Checks

Run workspace checks from repository root:

```bash
# Type checking
pnpm --filter api check-types
pnpm --filter client check-types
pnpm --filter web check-types

# Unit & Integration tests
pnpm --filter api test
pnpm --filter client test
pnpm --filter web test

# Production builds
pnpm --filter api build
pnpm --filter client build
pnpm --filter web build
```

## Admin role delegation

Role membership and role assignment authority are separate. An admin starts with no delegated roles. To assign or revoke a role, an ordinary admin needs both `assignRoles:ADMIN` and that role in their account's `assignableRoles` list. Holding a role does not grant authority to assign it. Giving someone a role never copies the grantor's delegation list.

Only an actor with `manage:all` can configure delegation or create, edit, and delete role definitions. SUPER roles cannot be delegated; only SUPER administrators can assign or revoke them. System role definitions remain immutable. Profile/status changes require the corresponding ADMIN permission and are restricted to accounts whose entire role membership falls within the actor's delegated scope. SUPER accounts are protected from ordinary administrators.

- `GET /api/v1/admin-users/role-assignment-options`: roles the current actor may assign.
- `PUT /api/v1/admin-users/:id/roles`: replace membership with `{ "roleIds": ["1"] }`. At least one role is required; both added and removed roles are checked.
- `PUT /api/v1/admin-users/:id/role-delegation`: SUPER-only delegation configuration with the same body; `[]` revokes all delegation. This does not grant the `assignRoles:ADMIN` permission itself.
- `PUT /api/v1/admin-users/:id`: profile fields only; `roleIds` is no longer accepted. Both admin creation endpoints validate assignment authority.

Existing accounts receive no delegated roles automatically. Apply `AddAdminRoleDelegation1797062265134` before starting the updated API; the permission catalog sync adds `assignRoles:ADMIN`. Then, as SUPER, add that permission to the intended role and configure the individual admin's delegation list in the admin edit page. No role ranks are used.

Role and delegation mutations use a PostgreSQL transaction advisory lock and re-read the actor after acquiring it. Demotion, admin deletion, and self-service deletion preserve the last active SUPER administrator. Admin JWT authentication reads current permissions and delegation from the database on each request.

The PostgreSQL regression suite creates and drops its own temporary database using connection credentials from `apps/api/.env.testing`. From `apps/api`, run `AUTHORIZATION_DB_TEST=1 node node_modules/jest/bin/jest.js --runInBand admin-authorization.postgres`. It covers HTTP policies, migration up/down, non-transitive delegation, revoked delegation, indirect escalation, and concurrent SUPER demotions. Authentication is substituted with a test actor loader; production JWT/session checks have their own tests.

To verify that migrations match the entity metadata, run `node -r ts-node/register/transpile-only test/check-authorization-schema.ts` from `apps/api`. This creates an isolated database, runs every migration, checks the schema builder, and invokes `migration:generate --check --dryrun` against the same database. It fails on any remaining diff and drops the temporary database afterward. It does not modify the configured application database.
