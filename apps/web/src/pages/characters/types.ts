export interface CharacterRow {
  id: string
  seriesId?: string | null
  series?: { id: string; name: string; slug: string } | null
  slug: string
  name: string
  avatarUrl?: string | null
  bannerUrl?: string | null
  status: 'active' | 'pending' | 'merged' | 'banned'
  isOfficial: boolean
  postsCount: number
  cosplayersCount: number
}

export interface CharacterDetail extends CharacterRow {
  translations?: {
    vi?: { name?: string; summary?: string; wiki?: string }
    en?: { name?: string; summary?: string; wiki?: string }
  }
  aliases?: string[]
}

export interface SeriesOption {
  id: string
  name: string
}
