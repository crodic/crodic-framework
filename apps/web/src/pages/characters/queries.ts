import { useQuery } from '@tanstack/react-query'
import { parsePaginatedResponse } from '@/lib/api-pagination'
import http from '@/lib/http'
import type { RestQueryParams } from '@/lib/query-builder'
import {
  characterDetailSchema,
  characterSummarySchema,
  type CharacterDetail,
} from './schema'

export async function apiGetAdminCharacters(params: RestQueryParams) {
  const response = await http.get('/admin/characters', { params })
  return parsePaginatedResponse(characterSummarySchema, response.data, params)
}

export async function apiGetAdminCharacterById(
  id: string
): Promise<CharacterDetail> {
  const response = await http.get(`/admin/characters/${id}`)
  return characterDetailSchema.parse(response.data)
}

export async function apiApproveAdminCharacter(id: string) {
  const response = await http.put(`/admin/characters/${id}`, {
    status: 'active',
    isOfficial: true,
  })
  return response.data
}

export async function apiDeleteAdminCharacter(id: string) {
  await http.delete(`/admin/characters/${id}`)
}

export async function apiMergeAdminCharacter(
  sourceId: string,
  targetId: string
) {
  const response = await http.post(`/admin/characters/${sourceId}/merge`, {
    targetId,
  })
  return response.data
}

export const useDataAdminCharactersOverview = (params: RestQueryParams) =>
  useQuery({
    queryKey: ['admin-characters', params],
    queryFn: () => apiGetAdminCharacters(params),
  })

export const useDataAdminCharacterDetail = (id: string) =>
  useQuery({
    queryKey: ['admin-character-detail', id],
    enabled: Boolean(id),
    queryFn: () => apiGetAdminCharacterById(id),
  })
