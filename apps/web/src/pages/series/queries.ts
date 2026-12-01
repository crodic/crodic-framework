import { useQuery } from '@tanstack/react-query'
import { parsePaginatedResponse } from '@/lib/api-pagination'
import http from '@/lib/http'
import type { RestQueryParams } from '@/lib/query-builder'
import {
  seriesDetailSchema,
  seriesSummarySchema,
  type SeriesDetail,
} from './schema'

export async function apiGetAdminSeries(params: RestQueryParams) {
  const response = await http.get('/admin/series', { params })
  return parsePaginatedResponse(seriesSummarySchema, response.data, params)
}

export async function apiGetAdminSeriesById(id: string): Promise<SeriesDetail> {
  const response = await http.get(`/admin/series/${id}`)
  return seriesDetailSchema.parse(response.data)
}

export async function apiApproveAdminSeries(id: string) {
  const response = await http.put(`/admin/series/${id}`, {
    status: 'active',
    isOfficial: true,
  })
  return response.data
}

export async function apiDeleteAdminSeries(id: string) {
  await http.delete(`/admin/series/${id}`)
}

export async function apiMergeAdminSeries(sourceId: string, targetId: string) {
  const response = await http.post(`/admin/series/${sourceId}/merge`, {
    targetId,
  })
  return response.data
}

export const useDataAdminSeriesOverview = (params: RestQueryParams) =>
  useQuery({
    queryKey: ['admin-series', params],
    queryFn: () => apiGetAdminSeries(params),
  })

export const useDataAdminSeriesDetail = (id: string) =>
  useQuery({
    queryKey: ['admin-series-detail', id],
    enabled: Boolean(id),
    queryFn: () => apiGetAdminSeriesById(id),
  })
