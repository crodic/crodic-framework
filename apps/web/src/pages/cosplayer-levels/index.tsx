import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Crown, Download, Edit2, Plus, Save, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { restApiErrorHandler } from '@/lib/rest-api-handler'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import {
  AdminFramePreview,
  FRAME_SVG_PRESETS,
  downloadFrameSvg,
} from './frame-preview'
import {
  apiCreateAvatarFrame,
  apiDeleteAvatarFrame,
  apiGetCosplayerLevelConfig,
  apiUpdateAvatarFrame,
  apiUpdateCosplayerLevelConfig,
  type AdminAvatarFrameItem,
  type AdminLevelConfigItem,
} from './queries'

const SVG_PRESETS = [
  'lv1_spark',
  'lv2_rose',
  'lv3_violet',
  'lv4_crystal',
  'lv5_prism',
  'lv6_chrysalis',
  'lv7_papillon',
  'lv8_celestial',
  'lv9_seraph',
  'lv10_sovereign',
]

export function PageCosplayerLevels() {
  const queryClient = useQueryClient()
  const { data, isLoading } = useQuery({
    queryKey: ['admin-cosplayer-level-config'],
    queryFn: apiGetCosplayerLevelConfig,
  })

  const [maxLevel, setMaxLevel] = useState(10)
  const [levels, setLevels] = useState<AdminLevelConfigItem[]>([])

  const [frameDialogOpen, setFrameDialogOpen] = useState(false)
  const [editingFrame, setEditingFrame] = useState<AdminAvatarFrameItem | null>(
    null
  )
  const [frameForm, setFrameForm] = useState({
    code: '',
    name: '',
    svgPreset: 'lv10_sovereign',
    imageUrl: '',
    isAnimated: false,
    scaleRatio: '1.3',
    isActive: true,
    sortOrder: '100',
  })

  useEffect(() => {
    if (data) {
      setMaxLevel(data.maxLevel)
      setLevels(data.levels)
    }
  }, [data])

  const handleMaxLevelChange = (nextMax: number) => {
    const clamped = Math.min(50, Math.max(1, Math.floor(nextMax || 1)))
    setMaxLevel(clamped)
    setLevels((prev) => {
      const map = new Map(prev.map((l) => [l.level, l]))
      const next: AdminLevelConfigItem[] = []
      let prevExp = -1
      for (let lvl = 1; lvl <= clamped; lvl++) {
        const existing = map.get(lvl)
        if (existing) {
          next.push(existing)
          prevExp = existing.minExp
        } else {
          const suggestedExp =
            prevExp < 0 ? 0 : Math.round(prevExp * 1.45 + 500)
          next.push({
            level: lvl,
            minExp: suggestedExp,
            title: `Level ${lvl}`,
            titleKey: null,
            frameCode: null,
          })
          prevExp = suggestedExp
        }
      }
      return next
    })
  }

  const saveConfigMutation = useMutation({
    mutationFn: apiUpdateCosplayerLevelConfig,
    onSuccess: (updated) => {
      queryClient.setQueryData(['admin-cosplayer-level-config'], updated)
      toast.success('Đã lưu cấu hình Level & gắn khung Avatar!')
    },
    onError: restApiErrorHandler,
  })

  const createFrameMutation = useMutation({
    mutationFn: apiCreateAvatarFrame,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['admin-cosplayer-level-config'],
      })
      setFrameDialogOpen(false)
      toast.success('Đã thêm khung Avatar mới!')
    },
    onError: restApiErrorHandler,
  })

  const updateFrameMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string
      payload: Parameters<typeof apiUpdateAvatarFrame>[1]
    }) => apiUpdateAvatarFrame(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['admin-cosplayer-level-config'],
      })
      setFrameDialogOpen(false)
      toast.success('Đã cập nhật khung Avatar!')
    },
    onError: restApiErrorHandler,
  })

  const deleteFrameMutation = useMutation({
    mutationFn: apiDeleteAvatarFrame,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['admin-cosplayer-level-config'],
      })
      toast.success('Đã xóa khung Avatar!')
    },
    onError: restApiErrorHandler,
  })

  const openCreateFrame = () => {
    setEditingFrame(null)
    setFrameForm({
      code: '',
      name: '',
      svgPreset: 'lv10_sovereign',
      imageUrl: '',
      isAnimated: false,
      scaleRatio: '1.3',
      isActive: true,
      sortOrder: String((data?.frames.length ?? 0) + 1),
    })
    setFrameDialogOpen(true)
  }

  const openEditFrame = (frame: AdminAvatarFrameItem) => {
    setEditingFrame(frame)
    setFrameForm({
      code: frame.code,
      name: frame.name,
      svgPreset: frame.svgPreset || 'none',
      imageUrl: frame.imageUrl || '',
      isAnimated: frame.isAnimated,
      scaleRatio: String(frame.scaleRatio ?? 1.3),
      isActive: frame.isActive,
      sortOrder: String(frame.sortOrder ?? 0),
    })
    setFrameDialogOpen(true)
  }

  const handleSaveFrame = () => {
    const svgPreset =
      frameForm.svgPreset && frameForm.svgPreset !== 'none'
        ? frameForm.svgPreset
        : null
    const imageUrl = frameForm.imageUrl.trim() || null
    const scaleRatio = Math.min(
      2,
      Math.max(1, Number(frameForm.scaleRatio) || 1.3)
    )
    const sortOrder = Math.trunc(Number(frameForm.sortOrder) || 0)

    if (editingFrame) {
      updateFrameMutation.mutate({
        id: editingFrame.id,
        payload: {
          name: frameForm.name.trim(),
          svgPreset,
          imageUrl,
          isAnimated: frameForm.isAnimated,
          scaleRatio,
          isActive: frameForm.isActive,
          sortOrder,
        },
      })
    } else {
      if (!frameForm.code.trim() || !frameForm.name.trim()) {
        toast.error('Vui lòng nhập Code và Tên khung')
        return
      }
      createFrameMutation.mutate({
        code: frameForm.code.trim().toLowerCase(),
        name: frameForm.name.trim(),
        svgPreset,
        imageUrl,
        isAnimated: frameForm.isAnimated,
        scaleRatio,
        isActive: frameForm.isActive,
        sortOrder,
      })
    }
  }

  return (
    <>
      <Header fixed>
        <div className='flex items-center gap-2 font-semibold'>
          <Crown className='h-5 w-5 text-violet-500' />
          <span>Quản lý Level &amp; Khung Avatar Cosplayer</span>
        </div>
      </Header>

      <Main className='space-y-6'>
        {/* 1. Max Level & Level Table */}
        <Card>
          <CardHeader className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
            <div>
              <CardTitle>Cấu hình Max Level, Mốc EXP &amp; Gắn Khung</CardTitle>
              <CardDescription>
                Điều chỉnh cấp độ tối đa (1–50), mốc EXP cần thiết và chọn khung
                Avatar mở khóa ở từng Level.
              </CardDescription>
            </div>

            <div className='flex items-center gap-3'>
              <div className='flex items-center gap-2'>
                <Label htmlFor='max-level-input' className='whitespace-nowrap'>
                  Max Level:
                </Label>
                <Input
                  id='max-level-input'
                  type='number'
                  min={1}
                  max={50}
                  value={maxLevel}
                  onChange={(e) => handleMaxLevelChange(Number(e.target.value))}
                  className='w-20'
                />
              </div>
              <Button
                disabled={isLoading || saveConfigMutation.isPending}
                onClick={() =>
                  saveConfigMutation.mutate({
                    maxLevel,
                    levels,
                  })
                }
              >
                <Save className='mr-1.5 h-4 w-4' />
                Lưu cấu hình Level
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className='overflow-x-auto'>
              <table className='w-full text-sm'>
                <thead>
                  <tr className='text-muted-foreground border-b text-left'>
                    <th className='py-2 pr-3 font-medium'>Level</th>
                    <th className='py-2 pr-3 font-medium'>Mốc EXP tối thiểu</th>
                    <th className='py-2 pr-3 font-medium'>Danh hiệu</th>
                    <th className='py-2 font-medium'>
                      Khung Avatar gắn vào Level
                    </th>
                  </tr>
                </thead>
                <tbody className='divide-y'>
                  {levels.map((lvl, idx) => (
                    <tr key={lvl.level}>
                      <td className='py-2.5 pr-3 font-bold'>Lv.{lvl.level}</td>
                      <td className='py-2.5 pr-3'>
                        <Input
                          type='number'
                          min={0}
                          disabled={lvl.level === 1}
                          value={lvl.minExp}
                          onChange={(e) => {
                            const val = Math.max(
                              0,
                              Math.floor(Number(e.target.value) || 0)
                            )
                            setLevels((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, minExp: val } : item
                              )
                            )
                          }}
                          className='w-32'
                        />
                      </td>
                      <td className='py-2.5 pr-3'>
                        <Input
                          value={lvl.title}
                          onChange={(e) => {
                            const val = e.target.value
                            setLevels((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, title: val } : item
                              )
                            )
                          }}
                          className='min-w-[180px]'
                        />
                      </td>
                      <td className='py-2.5'>
                        <div className='flex items-center gap-2.5'>
                          {(() => {
                            const selectedFrame = (data?.frames ?? []).find(
                              (f) => f.code === lvl.frameCode
                            )
                            return (
                              <AdminFramePreview
                                svgPreset={selectedFrame?.svgPreset}
                                imageUrl={selectedFrame?.imageUrl}
                                size={36}
                              />
                            )
                          })()}
                          <Select
                            value={lvl.frameCode || 'none'}
                            onValueChange={(val) => {
                              setLevels((prev) =>
                                prev.map((item, i) =>
                                  i === idx
                                    ? {
                                        ...item,
                                        frameCode: val === 'none' ? null : val,
                                      }
                                    : item
                                )
                              )
                            }}
                          >
                            <SelectTrigger className='min-w-[220px]'>
                              <SelectValue placeholder='Chưa gắn khung' />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value='none'>
                                — Không gắn khung —
                              </SelectItem>
                              {(data?.frames ?? []).map((f) => (
                                <SelectItem key={f.code} value={f.code}>
                                  {f.name} ({f.code})
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* 2. Avatar Frames Repository */}
        <Card>
          <CardHeader className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
            <div>
              <CardTitle>Kho Khung Avatar</CardTitle>
              <CardDescription>
                Quản lý danh sách khung Avatar (sử dụng SVG Preset có sẵn hoặc
                dán URL ảnh PNG/WebP/SVG tùy chỉnh).
              </CardDescription>
            </div>
            <Button onClick={openCreateFrame}>
              <Plus className='mr-1.5 h-4 w-4' />
              Thêm khung mới
            </Button>
          </CardHeader>
          <CardContent>
            <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3'>
              {(data?.frames ?? []).map((frame) => (
                <div
                  key={frame.id}
                  className='flex items-center justify-between gap-3 rounded-xl border p-3.5'
                >
                  <div className='flex min-w-0 items-center gap-3'>
                    <AdminFramePreview
                      svgPreset={frame.svgPreset}
                      imageUrl={frame.imageUrl}
                      size={48}
                    />
                    <div className='min-w-0 space-y-1'>
                      <div className='flex items-center gap-2'>
                        <span className='truncate font-semibold'>
                          {frame.name}
                        </span>
                        {!frame.isActive && (
                          <Badge variant='secondary'>Ẩn</Badge>
                        )}
                        {frame.minLevel !== null && (
                          <Badge variant='outline'>Lv.{frame.minLevel}</Badge>
                        )}
                      </div>
                      <div className='text-muted-foreground truncate font-mono text-xs'>
                        {frame.code}
                        {frame.imageUrl
                          ? ' • Custom URL'
                          : ` • ${frame.svgPreset || 'none'}`}
                      </div>
                    </div>
                  </div>
                  <div className='flex shrink-0 items-center gap-1'>
                    {frame.svgPreset && FRAME_SVG_PRESETS[frame.svgPreset] && (
                      <Button
                        size='icon'
                        variant='ghost'
                        onClick={() => downloadFrameSvg(frame.svgPreset!)}
                        title='Tải file .svg'
                        aria-label='Tải file .svg'
                      >
                        <Download className='h-4 w-4' />
                      </Button>
                    )}
                    <Button
                      size='icon'
                      variant='ghost'
                      onClick={() => openEditFrame(frame)}
                      aria-label='Sửa khung'
                    >
                      <Edit2 className='h-4 w-4' />
                    </Button>
                    <Button
                      size='icon'
                      variant='ghost'
                      className='text-destructive'
                      disabled={deleteFrameMutation.isPending}
                      onClick={() => deleteFrameMutation.mutate(frame.id)}
                      aria-label='Xóa khung'
                    >
                      <Trash2 className='h-4 w-4' />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </Main>

      {/* Create / Edit Frame Dialog */}
      <Dialog open={frameDialogOpen} onOpenChange={setFrameDialogOpen}>
        <DialogContent className='sm:max-w-[460px]'>
          <DialogHeader>
            <DialogTitle>
              {editingFrame ? 'Sửa Khung Avatar' : 'Thêm Khung Avatar mới'}
            </DialogTitle>
            <DialogDescription>
              Sau khi tạo khung, bạn có thể gắn khung vào bất kỳ Level nào ở
              bảng phía trên.
            </DialogDescription>
          </DialogHeader>
          <div className='space-y-4 py-2'>
            <div className='flex justify-center py-1'>
              <AdminFramePreview
                svgPreset={
                  frameForm.svgPreset !== 'none' ? frameForm.svgPreset : null
                }
                imageUrl={frameForm.imageUrl.trim() || null}
                size={76}
              />
            </div>
            <div className='space-y-1.5'>
              <Label htmlFor='frame-code'>Mã khung (Code)</Label>
              <Input
                id='frame-code'
                disabled={Boolean(editingFrame)}
                placeholder='vd: lv11_galaxy'
                value={frameForm.code}
                onChange={(e) =>
                  setFrameForm((p) => ({ ...p, code: e.target.value }))
                }
              />
            </div>
            <div className='space-y-1.5'>
              <Label htmlFor='frame-name'>Tên hiển thị</Label>
              <Input
                id='frame-name'
                placeholder='vd: Hào Quang Thiên Hà'
                value={frameForm.name}
                onChange={(e) =>
                  setFrameForm((p) => ({ ...p, name: e.target.value }))
                }
              />
            </div>
            <div className='space-y-1.5'>
              <Label>SVG Preset có sẵn</Label>
              <Select
                value={frameForm.svgPreset}
                onValueChange={(val) =>
                  setFrameForm((p) => ({ ...p, svgPreset: val }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='none'>Không dùng Preset</SelectItem>
                  {SVG_PRESETS.map((preset) => (
                    <SelectItem key={preset} value={preset}>
                      {preset}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className='space-y-1.5'>
              <Label htmlFor='frame-image-url'>
                Hoặc Image URL (PNG/WebP/SVG trong suốt)
              </Label>
              <Input
                id='frame-image-url'
                placeholder='https://...'
                value={frameForm.imageUrl}
                onChange={(e) =>
                  setFrameForm((p) => ({ ...p, imageUrl: e.target.value }))
                }
              />
            </div>
            <div className='grid grid-cols-2 gap-3'>
              <div className='space-y-1.5'>
                <Label htmlFor='frame-scale'>Scale Ratio</Label>
                <Input
                  id='frame-scale'
                  type='number'
                  step='0.02'
                  min='1'
                  max='2'
                  value={frameForm.scaleRatio}
                  onChange={(e) =>
                    setFrameForm((p) => ({ ...p, scaleRatio: e.target.value }))
                  }
                />
              </div>
              <div className='space-y-1.5'>
                <Label htmlFor='frame-sort'>Thứ tự</Label>
                <Input
                  id='frame-sort'
                  type='number'
                  value={frameForm.sortOrder}
                  onChange={(e) =>
                    setFrameForm((p) => ({ ...p, sortOrder: e.target.value }))
                  }
                />
              </div>
            </div>
            <div className='flex items-center justify-between pt-1'>
              <Label htmlFor='frame-active'>Đang kích hoạt</Label>
              <Switch
                id='frame-active'
                checked={frameForm.isActive}
                onCheckedChange={(checked) =>
                  setFrameForm((p) => ({ ...p, isActive: checked }))
                }
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              type='button'
              variant='outline'
              onClick={() => setFrameDialogOpen(false)}
            >
              Hủy
            </Button>
            <Button
              type='button'
              disabled={
                createFrameMutation.isPending || updateFrameMutation.isPending
              }
              onClick={handleSaveFrame}
            >
              Lưu khung
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
