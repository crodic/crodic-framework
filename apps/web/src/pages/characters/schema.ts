import { z } from 'zod'

export const CharacterColumnKey = {
  name: 'name',
  seriesId: 'seriesId',
  status: 'status',
  postsCount: 'postsCount',
  cosplayersCount: 'cosplayersCount',
  createdAt: 'createdAt',
} as const

export const characterSummarySchema = z.object({
  id: z.union([z.string(), z.number()]).transform(String),
  seriesId: z
    .union([z.string(), z.number()])
    .transform(String)
    .nullable()
    .optional(),
  series: z
    .object({
      id: z.union([z.string(), z.number()]).transform(String),
      name: z.string(),
      slug: z.string(),
      posterUrl: z.string().nullable().optional(),
    })
    .nullable()
    .optional(),
  slug: z.string(),
  name: z.string(),
  translatedName: z.string().nullable().optional(),
  shortSummary: z.string().nullable().optional(),
  avatarUrl: z.string().nullable().optional(),
  bannerUrl: z.string().nullable().optional(),
  safetyRating: z.string().default('safe'),
  status: z.enum(['active', 'pending', 'merged', 'banned']).default('active'),
  isOfficial: z.boolean().default(false),
  postsCount: z.coerce.number().default(0),
  cosplayersCount: z.coerce.number().default(0),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
})

export const characterDetailSchema = characterSummarySchema.extend({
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

export type CharacterSummary = z.infer<typeof characterSummarySchema>
export type CharacterDetail = z.infer<typeof characterDetailSchema>
