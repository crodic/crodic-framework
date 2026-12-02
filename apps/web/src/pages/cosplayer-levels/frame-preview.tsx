export function AdminFramePreview({
  imageUrl,
  scaleRatio = 1.45,
  size = 48,
}: {
  imageUrl?: string | null
  scaleRatio?: number | null
  size?: number
}) {
  const safeRatio =
    typeof scaleRatio === 'number' && Number.isFinite(scaleRatio)
      ? Math.min(2.5, Math.max(1, scaleRatio))
      : 1.45
  const avatarPx = Math.round(size * 0.66)
  const framePx = Math.round(avatarPx * safeRatio)

  return (
    <div
      className='relative inline-flex shrink-0 items-center justify-center'
      style={{ width: size, height: size }}
    >
      <div
        className='bg-muted text-muted-foreground ring-border/60 flex items-center justify-center rounded-full text-[10px] font-semibold ring-1 select-none'
        style={{ width: avatarPx, height: avatarPx }}
      >
        KS
      </div>
      {imageUrl ? (
        <img
          src={imageUrl}
          alt=''
          aria-hidden='true'
          className='pointer-events-none absolute top-1/2 left-1/2 max-w-none -translate-x-1/2 -translate-y-1/2 object-contain select-none'
          style={{ width: framePx, height: framePx }}
        />
      ) : null}
    </div>
  )
}
