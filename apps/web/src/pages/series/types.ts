export interface SeriesRow {
  id: string
  slug: string
  name: string
  translatedName?: string | null
  shortSummary?: string | null
  mediaType: string
  posterUrl?: string | null
  bannerUrl?: string | null
  safetyRating: string
  status: 'active' | 'pending' | 'merged' | 'banned'
  isOfficial: boolean
  charactersCount: number
  postsCount: number
}

export interface SeriesDetail extends SeriesRow {
  translations?: {
    vi?: { name?: string; summary?: string; wiki?: string }
    en?: { name?: string; summary?: string; wiki?: string }
  }
  aliases?: string[]
}
