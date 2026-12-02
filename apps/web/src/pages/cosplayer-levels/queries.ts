import http from '@/lib/http'

export interface AdminLevelConfigItem {
  level: number
  minExp: number
  title: string
  titleKey?: string | null
  frameId?: string | null
}

export interface AdminAvatarFrameItem {
  id: string
  name: string
  imageUrl: string
  scaleRatio: number
  isActive: boolean
  sortOrder: number
  minLevel: number | null
}

export interface AdminCosplayerLevelConfigResponse {
  maxLevel: number
  levels: AdminLevelConfigItem[]
  frames: AdminAvatarFrameItem[]
}

export async function apiGetCosplayerLevelConfig(): Promise<AdminCosplayerLevelConfigResponse> {
  const { data } = await http.get<AdminCosplayerLevelConfigResponse>(
    '/admin/cosplayer-levels/config'
  )
  return data
}

export async function apiUpdateCosplayerLevelConfig(payload: {
  maxLevel: number
  levels: AdminLevelConfigItem[]
}): Promise<AdminCosplayerLevelConfigResponse> {
  const { data } = await http.put<AdminCosplayerLevelConfigResponse>(
    '/admin/cosplayer-levels/config',
    payload
  )
  return data
}

export async function apiCreateAvatarFrame(payload: {
  name: string
  imageUrl: string
  scaleRatio?: number
  isActive?: boolean
  sortOrder?: number
}): Promise<AdminAvatarFrameItem> {
  const { data } = await http.post<AdminAvatarFrameItem>(
    '/admin/cosplayer-levels/frames',
    payload
  )
  return data
}

export async function apiUpdateAvatarFrame(
  id: string,
  payload: Partial<{
    name: string
    imageUrl: string
    scaleRatio: number
    isActive: boolean
    sortOrder: number
  }>
): Promise<AdminAvatarFrameItem> {
  const { data } = await http.patch<AdminAvatarFrameItem>(
    `/admin/cosplayer-levels/frames/${id}`,
    payload
  )
  return data
}

export async function apiDeleteAvatarFrame(id: string): Promise<void> {
  await http.delete(`/admin/cosplayer-levels/frames/${id}`)
}

export interface UserGrantedAvatarFrame {
  id: string
  userId: string
  frameId: string
  source: string
  sourceRefId?: string | null
  note?: string | null
  expiresAt?: string | null
  createdAt: string
}

export async function apiGetUserGrantedFrames(
  userId: string
): Promise<UserGrantedAvatarFrame[]> {
  const { data } = await http.get<UserGrantedAvatarFrame[]>(
    `/admin/cosplayer-levels/users/${userId}/frames`
  )
  return data || []
}

export async function apiGrantFrameToUser(
  userId: string,
  payload: {
    frameId: string
    source?: string
    sourceRefId?: string | null
    note?: string | null
    expiresAt?: string | null
  }
): Promise<UserGrantedAvatarFrame> {
  const { data } = await http.post<UserGrantedAvatarFrame>(
    `/admin/cosplayer-levels/users/${userId}/frames`,
    payload
  )
  return data
}

export async function apiRevokeFrameFromUser(
  userId: string,
  frameId: string
): Promise<void> {
  await http.delete(`/admin/cosplayer-levels/users/${userId}/frames/${frameId}`)
}

export interface UserLevelFrameItem extends AdminAvatarFrameItem {
  unlocked: boolean
  granted: boolean
  grantSource?: string | null
  expiresAt?: string | null
  equipped: boolean
}

export interface UserLevelSummaryResponse {
  level: number
  maxLevel: number
  exp: number
  title: string
  titleKey?: string | null
  currentLevelExp: number
  nextLevelExp: number | null
  progressPercent: number
  equippedFrameId: string | null
  tiers: AdminLevelConfigItem[]
  frames: UserLevelFrameItem[]
}

export async function apiGetUserLevelSummary(
  userId: string
): Promise<UserLevelSummaryResponse> {
  const { data } = await http.get<UserLevelSummaryResponse>(
    `/admin/cosplayer-levels/users/${userId}/summary`
  )
  return data
}
