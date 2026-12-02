import { useId } from 'react'

export const FRAME_SVG_PRESETS: Record<string, string> = {
  lv1_spark: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g1" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#94A3B8"/><stop offset="50%" stop-color="#CBD5E1"/><stop offset="100%" stop-color="#64748B"/></linearGradient></defs><circle cx="60" cy="60" r="53" fill="none" stroke="url(#g1)" stroke-width="2.5"/><circle cx="60" cy="60" r="49.5" fill="none" stroke="#E2E8F0" stroke-width="0.75" stroke-dasharray="3 4" opacity="0.75"/><path d="M60 2 L62.5 7 L67.5 9.5 L62.5 12 L60 17 L57.5 12 L52.5 9.5 L57.5 7 Z" fill="#E2E8F0" stroke="#64748B" stroke-width="0.8"/></svg>`,
  lv2_rose: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g2" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#F472B6"/><stop offset="50%" stop-color="#EC4899"/><stop offset="100%" stop-color="#BE185D"/></linearGradient></defs><circle cx="60" cy="60" r="53" fill="none" stroke="url(#g2)" stroke-width="3"/><circle cx="60" cy="60" r="49" fill="none" stroke="#FBCFE8" stroke-width="1" opacity="0.8"/><path d="M60 109 L48 103 C45 101 44 107 48 110 L56 112 Z" fill="#EC4899" stroke="#FDF2F8" stroke-width="0.9"/><path d="M60 109 L72 103 C75 101 76 107 72 110 L64 112 Z" fill="#EC4899" stroke="#FDF2F8" stroke-width="0.9"/><circle cx="60" cy="110" r="3" fill="#FDF2F8" stroke="#EC4899" stroke-width="1"/></svg>`,
  lv3_violet: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g3" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#A78BFA"/><stop offset="50%" stop-color="#7C3AED"/><stop offset="100%" stop-color="#5B21B6"/></linearGradient></defs><circle cx="60" cy="60" r="53.5" fill="none" stroke="url(#g3)" stroke-width="3.5"/><circle cx="60" cy="60" r="49" fill="none" stroke="#DDD6FE" stroke-width="1" stroke-dasharray="6 3"/><polygon points="60,3 64,9 60,15 56,9" fill="#A78BFA" stroke="#F5F3FF" stroke-width="1"/><polygon points="60,105 64,111 60,117 56,111" fill="#EC4899" stroke="#FDF2F8" stroke-width="1"/></svg>`,
  lv4_crystal: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 124 124"><defs><linearGradient id="g4" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#22D3EE"/><stop offset="50%" stop-color="#8B5CF6"/><stop offset="100%" stop-color="#EC4899"/></linearGradient></defs><circle cx="62" cy="62" r="54" fill="none" stroke="url(#g4)" stroke-width="3.5"/><circle cx="62" cy="62" r="49.5" fill="none" stroke="#A5F3FC" stroke-width="1" stroke-dasharray="5 3" opacity="0.8"/><polygon points="22,18 28,22 24,28 18,24" fill="#22D3EE" stroke="#ECFEFF" stroke-width="0.9"/><polygon points="102,18 106,24 100,28 96,22" fill="#EC4899" stroke="#FDF2F8" stroke-width="0.9"/><polygon points="22,106 18,100 24,96 28,102" fill="#A78BFA" stroke="#F5F3FF" stroke-width="0.9"/><polygon points="102,106 96,102 100,96 106,100" fill="#22D3EE" stroke="#ECFEFF" stroke-width="0.9"/></svg>`,
  lv5_prism: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g5" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#22D3EE"/><stop offset="50%" stop-color="#7C3AED"/><stop offset="100%" stop-color="#EC4899"/></linearGradient></defs><circle cx="60" cy="60" r="53.5" fill="none" stroke="url(#g5)" stroke-width="4"/><circle cx="60" cy="60" r="49" fill="none" stroke="#A5F3FC" stroke-width="1" opacity="0.85"/><polygon points="60,2 64,8 60,14 56,8" fill="#22D3EE" stroke="#ECFEFF" stroke-width="1"/><polygon points="60,106 64,112 60,118 56,112" fill="#EC4899" stroke="#FDF2F8" stroke-width="1"/><polygon points="2,60 8,56 14,60 8,64" fill="#A78BFA" stroke="#F5F3FF" stroke-width="1"/><polygon points="106,60 112,56 118,60 112,64" fill="#22D3EE" stroke="#ECFEFF" stroke-width="1"/></svg>`,
  lv6_chrysalis: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 132 132"><defs><linearGradient id="g6" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FDE047"/><stop offset="50%" stop-color="#EC4899"/><stop offset="100%" stop-color="#7C3AED"/></linearGradient></defs><circle cx="66" cy="66" r="57" fill="none" stroke="url(#g6)" stroke-width="4"/><circle cx="66" cy="66" r="52" fill="none" stroke="#FDE047" stroke-width="1.2" stroke-dasharray="7 4" opacity="0.85"/><path d="M15 62 C5 50, 9 36, 20 42 C25 45, 22 55, 17 61 Z" fill="#7C3AED" stroke="#FDE047" stroke-width="1.1"/><path d="M117 62 C127 50, 123 36, 112 42 C107 45, 110 55, 115 61 Z" fill="#7C3AED" stroke="#FDE047" stroke-width="1.1"/><polygon points="66,4 70,10 66,16 62,10" fill="#FDE047" stroke="#FEF9C3" stroke-width="0.9"/><polygon points="66,116 70,122 66,128 62,122" fill="#EC4899" stroke="#FDE047" stroke-width="0.9"/></svg>`,
  lv7_papillon: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 140"><defs><linearGradient id="g7" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#EC4899"/><stop offset="50%" stop-color="#7C3AED"/><stop offset="100%" stop-color="#22D3EE"/></linearGradient><linearGradient id="w7" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#F472B6"/><stop offset="100%" stop-color="#7C3AED"/></linearGradient></defs><circle cx="70" cy="70" r="60" fill="none" stroke="url(#g7)" stroke-width="4.5"/><circle cx="70" cy="70" r="55" fill="none" stroke="#FDE047" stroke-width="1" stroke-dasharray="4 4" opacity="0.8"/><path d="M16 58 C4 44, 6 24, 22 30 C30 34, 26 48, 20 56 Z" fill="url(#w7)" stroke="#FBCFE8" stroke-width="1.2"/><path d="M124 58 C136 44, 134 24, 118 30 C110 34, 114 48, 120 56 Z" fill="url(#w7)" stroke="#FBCFE8" stroke-width="1.2"/><polygon points="70,121 76,129 70,137 64,129" fill="#22D3EE" stroke="#FDE047" stroke-width="1.2"/></svg>`,
  lv8_celestial: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 148 148"><defs><linearGradient id="g8" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#22D3EE"/><stop offset="50%" stop-color="#7C3AED"/><stop offset="100%" stop-color="#EC4899"/></linearGradient><linearGradient id="w8" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#22D3EE"/><stop offset="100%" stop-color="#5B21B6"/></linearGradient></defs><circle cx="74" cy="74" r="62" fill="none" stroke="url(#g8)" stroke-width="4.5"/><circle cx="74" cy="74" r="57" fill="none" stroke="#A5F3FC" stroke-width="1.2" stroke-dasharray="6 4"/><path d="M17 62 C3 44, 8 20, 27 28 C37 32, 31 49, 22 59 Z" fill="url(#w8)" stroke="#A5F3FC" stroke-width="1.3"/><path d="M19 76 C7 86, 11 106, 26 100 C33 97, 29 84, 22 77 Z" fill="url(#w8)" stroke="#F472B6" stroke-width="1.1"/><path d="M131 62 C145 44, 140 20, 121 28 C111 32, 117 49, 126 59 Z" fill="url(#w8)" stroke="#A5F3FC" stroke-width="1.3"/><path d="M129 76 C141 86, 137 106, 122 100 C115 97, 119 84, 126 77 Z" fill="url(#w8)" stroke="#F472B6" stroke-width="1.1"/><polygon points="74,5 77,11 83,12 77,14 74,20 71,14 65,12 71,11" fill="#A5F3FC" stroke="#22D3EE" stroke-width="0.9"/><polygon points="74,129 80,137 74,145 68,137" fill="#EC4899" stroke="#A5F3FC" stroke-width="1.2"/></svg>`,
  lv9_seraph: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 154 154"><defs><linearGradient id="g9" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FDE047"/><stop offset="50%" stop-color="#EC4899"/><stop offset="100%" stop-color="#7C3AED"/></linearGradient><linearGradient id="w9" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#EC4899"/><stop offset="100%" stop-color="#5B21B6"/></linearGradient></defs><circle cx="77" cy="77" r="64" fill="none" stroke="url(#g9)" stroke-width="5"/><circle cx="77" cy="77" r="59" fill="none" stroke="#FDE047" stroke-width="1.6"/><path d="M18 65 C4 45, 8 19, 28 28 C39 33, 33 51, 23 62 Z" fill="url(#w9)" stroke="#FDE047" stroke-width="1.4"/><path d="M20 79 C7 89, 11 110, 27 104 C35 101, 31 87, 23 80 Z" fill="url(#w9)" stroke="#FBCFE8" stroke-width="1.2"/><path d="M136 65 C150 45, 146 19, 126 28 C115 33, 121 51, 131 62 Z" fill="url(#w9)" stroke="#FDE047" stroke-width="1.4"/><path d="M134 79 C147 89, 143 110, 127 104 C119 101, 123 87, 131 80 Z" fill="url(#w9)" stroke="#FBCFE8" stroke-width="1.2"/><path d="M66 14 L71 6 L77 11 L83 6 L88 14 Z" fill="#FDE047" stroke="#FEF9C3" stroke-width="1"/><path d="M75 139 L60 133 C56 131, 55 139, 60 143 L72 145 Z" fill="#EC4899" stroke="#FDE047" stroke-width="1"/><path d="M79 139 L94 133 C98 131, 99 139, 94 143 L82 145 Z" fill="#EC4899" stroke="#FDE047" stroke-width="1"/><circle cx="77" cy="141" r="3.5" fill="#FDE047" stroke="#EC4899" stroke-width="1"/></svg>`,
  lv10_sovereign: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><defs><linearGradient id="g10" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FDE047"/><stop offset="50%" stop-color="#F59E0B"/><stop offset="100%" stop-color="#D97706"/></linearGradient><linearGradient id="p10" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#22D3EE"/><stop offset="45%" stop-color="#7C3AED"/><stop offset="100%" stop-color="#EC4899"/></linearGradient><linearGradient id="w10" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#5B21B6"/><stop offset="55%" stop-color="#7C3AED"/><stop offset="100%" stop-color="#EC4899"/></linearGradient></defs><circle cx="80" cy="80" r="65" fill="none" stroke="url(#p10)" stroke-width="5"/><circle cx="80" cy="80" r="60" fill="none" stroke="url(#g10)" stroke-width="2.2"/><circle cx="80" cy="80" r="69" fill="none" stroke="#22D3EE" stroke-width="0.9" stroke-dasharray="6 5" opacity="0.75"/><path d="M19 68 C4 48, 8 20, 29 29 C40 34, 34 52, 24 64 Z" fill="url(#w10)" stroke="url(#g10)" stroke-width="1.6"/><path d="M21 82 C7 92, 12 114, 28 108 C36 105, 32 90, 24 83 Z" fill="url(#w10)" stroke="#22D3EE" stroke-width="1.2"/><path d="M141 68 C156 48, 152 20, 131 29 C120 34, 126 52, 136 64 Z" fill="url(#w10)" stroke="url(#g10)" stroke-width="1.6"/><path d="M139 82 C153 92, 148 114, 132 108 C124 105, 128 90, 136 83 Z" fill="url(#w10)" stroke="#22D3EE" stroke-width="1.2"/><path d="M66 15 L71 5 L80 12 L89 5 L94 15 Z" fill="url(#g10)" stroke="#FEF08A" stroke-width="1"/><circle cx="80" cy="12" r="2.2" fill="#22D3EE"/><path d="M78 144 L61 137 C56 135, 55 144, 61 148 L74 150 Z" fill="#EC4899" stroke="#FDE047" stroke-width="1.1"/><path d="M82 144 L99 137 C104 135, 105 144, 99 148 L86 150 Z" fill="#EC4899" stroke="#FDE047" stroke-width="1.1"/><polygon points="80,138 86,146 80,154 74,146" fill="#22D3EE" stroke="#FEF08A" stroke-width="1.3"/></svg>`,
}

function scopeSvgIds(rawSvg: string, uid: string): string {
  const ids = new Set<string>()
  const idRegex = /\bid=["']([^"']+)["']/g
  let match: RegExpExecArray | null
  while ((match = idRegex.exec(rawSvg)) !== null) {
    if (match[1]) ids.add(match[1])
  }
  let scoped = rawSvg
  for (const id of ids) {
    const safeId = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const nextId = `${uid}-${id}`
    scoped = scoped
      .replace(new RegExp(`\\bid=["']${safeId}["']`, 'g'), `id="${nextId}"`)
      .replace(new RegExp(`url\\(#${safeId}\\)`, 'g'), `url(#${nextId})`)
      .replace(
        new RegExp(`(xlink:)?href=["']#${safeId}["']`, 'g'),
        (_, xlink) => `${xlink || ''}href="#${nextId}"`
      )
  }
  return scoped
}

export function downloadFrameSvg(
  presetKey: string,
  customSvgCode?: string | null
) {
  const svg = customSvgCode?.trim() || FRAME_SVG_PRESETS[presetKey]
  if (!svg) return
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${presetKey || 'avatar_frame'}.svg`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export function AdminFramePreview({
  svgPreset,
  svgCode,
  imageUrl,
  size = 48,
}: {
  svgPreset?: string | null
  svgCode?: string | null
  imageUrl?: string | null
  size?: number
}) {
  const uid = useId().replace(/:/g, '')
  const rawSvg =
    svgCode?.trim() || (svgPreset ? FRAME_SVG_PRESETS[svgPreset] : undefined)
  const scopedSvg = rawSvg ? scopeSvgIds(rawSvg, uid) : undefined

  return (
    <div
      className='relative inline-flex shrink-0 items-center justify-center'
      style={{ width: size, height: size }}
    >
      <div className='bg-muted text-muted-foreground flex h-[76%] w-[76%] items-center justify-center rounded-full text-[10px] font-bold'>
        KS
      </div>
      {imageUrl ? (
        <img
          src={imageUrl}
          alt=''
          className='pointer-events-none absolute inset-0 h-full w-full object-contain'
        />
      ) : scopedSvg ? (
        <div
          className='pointer-events-none absolute inset-0 h-full w-full [&>svg]:h-full [&>svg]:w-full'
          dangerouslySetInnerHTML={{ __html: scopedSvg }}
        />
      ) : null}
    </div>
  )
}
