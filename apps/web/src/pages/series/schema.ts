import { z } from 'zod'

export const SeriesColumnKey = {
  name: 'name',
  mediaType: 'mediaType',
  status: 'status',
  postsCount: 'postsCount',
  charactersCount: 'charactersCount',
  createdAt: 'createdAt',
} as const

export const seriesSummarySchema = z.object({
  id: z.union([z.string(), z.number()]).transform(String),
  slug: z.string(),
  name: z.string(),
  translatedName: z.string().nullable().optional(),
  shortSummary: z.string().nullable().optional(),
  mediaType: z.string().default('other'),
  posterUrl: z.string().nullable().optional(),
  bannerUrl: z.string().nullable().optional(),
  safetyRating: z.string().default('safe'),
  status: z.enum(['active', 'pending', 'merged', 'banned']).default('active'),
  isOfficial: z.boolean().default(false),
  charactersCount: z.coerce.number().default(0),
  postsCount: z.coerce.number().default(0),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
})

export const seriesDetailSchema = seriesSummarySchema.extend({
  translations: z
    .object({
      vi: z
        .object({
          name: z.string().optional(),
          summary: z.string().optional(),
          wiki: z.string().optional(),
        })
        .optional(),
      en: z
        .object({
          name: z.string().optional(),
          summary: z.string().optional(),
          wiki: z.string().optional(),
        })
        .optional(),
    })
    .optional(),
  aliases: z.array(z.string()).optional(),
})

export type SeriesSummary = z.infer<typeof seriesSummarySchema>
export type SeriesDetail = z.infer<typeof seriesDetailSchema>
