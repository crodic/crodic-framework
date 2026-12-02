import http from '@/lib/http'

export interface AdminLevelConfigItem {
  level: number
  minExp: number
  title: string
  titleKey?: string | null
  frameCode?: string | null
}

export interface AdminAvatarFrameItem {
  id: string
  code: string
  name: string
  nameKey?: string | null
  svgPreset?: string | null
  imageUrl?: string | null
  isAnimated: boolean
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
  code: string
  name: string
  svgPreset?: string | null
  imageUrl?: string | null
  isAnimated?: boolean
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
    svgPreset: string | null
    imageUrl: string | null
    isAnimated: boolean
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
