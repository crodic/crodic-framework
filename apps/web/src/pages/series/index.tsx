import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  BadgeCheck,
  CheckCircle2,
  GitMerge,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import http from '@/lib/http'
import { useBreadcrumb } from '@/hooks/use-breadcrumb'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { Main } from '@/components/layout/main'
import { PageHeader } from '@/components/layout/page-shell'

interface SeriesRow {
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

interface SeriesDetail extends SeriesRow {
  translations?: {
    vi?: { name?: string; summary?: string; wiki?: string }
    en?: { name?: string; summary?: string; wiki?: string }
  }
  aliases?: string[]
}

const STATUS_BADGE: Record<string, string> = {
  active: 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30',
  pending: 'bg-amber-500/15 text-amber-600 border-amber-500/30',
  banned: 'bg-rose-500/15 text-rose-600 border-rose-500/30',
  merged: 'bg-slate-500/15 text-slate-500 border-slate-500/30',
}

export function PageSeriesOverview() {
  const queryClient = useQueryClient()
  useBreadcrumb([{ title: 'Quản lý Series' }])

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [editing, setEditing] = useState<SeriesDetail | null>(null)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [mergeSource, setMergeSource] = useState<SeriesRow | null>(null)
  const [mergeTargetId, setMergeTargetId] = useState('')

  // Form state
  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [mediaType, setMediaType] = useState('other')
  const [posterUrl, setPosterUrl] = useState('')
  const [bannerUrl, setBannerUrl] = useState('')
  const [status, setStatus] = useState('active')
  const [isOfficial, setIsOfficial] = useState(true)
  const [aliasesText, setAliasesText] = useState('')
  const [viSummary, setViSummary] = useState('')
  const [enSummary, setEnSummary] = useState('')

  const { data, isLoading } = useQuery({
    queryKey: ['admin-series', search, statusFilter],
    queryFn: async () => {
      const params: Record<string, any> = { limit: 100, sort: '-createdAt' }
      if (search.trim()) params['filter[search]'] = search.trim()
      if (statusFilter !== 'all') params['filter[status]'] = statusFilter
      const res = await http.get('/admin/series', { params })
      return (res.data?.data ?? []) as SeriesRow[]
    },
  })

  const seriesList = data ?? []

  const openCreate = () => {
    setEditing(null)
    setName('')
    setSlug('')
    setMediaType('other')
    setPosterUrl('')
    setBannerUrl('')
    setStatus('active')
    setIsOfficial(true)
    setAliasesText('')
    setViSummary('')
    setEnSummary('')
    setIsFormOpen(true)
  }

  const openEdit = async (row: SeriesRow) => {
    try {
      const res = await http.get(`/admin/series/${row.id}`)
      const detail = res.data as SeriesDetail
      setEditing(detail)
      setName(detail.name)
      setSlug(detail.slug)
      setMediaType(detail.mediaType || 'other')
      setPosterUrl(detail.posterUrl || '')
      setBannerUrl(detail.bannerUrl || '')
      setStatus(detail.status)
      setIsOfficial(detail.isOfficial)
      setAliasesText((detail.aliases || []).join(', '))
      setViSummary(detail.translations?.vi?.summary || '')
      setEnSummary(detail.translations?.en?.summary || '')
      setIsFormOpen(true)
    } catch {
      toast.error('Không thể tải chi tiết Series')
    }
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: name.trim(),
        slug: slug.trim() || undefined,
        mediaType,
        posterUrl: posterUrl.trim() || undefined,
        bannerUrl: bannerUrl.trim() || undefined,
        status,
        isOfficial,
        aliases: aliasesText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        translations: {
          vi: { summary: viSummary.trim() || undefined },
          en: { summary: enSummary.trim() || undefined },
        },
      }
      if (editing) {
        await http.put(`/admin/series/${editing.id}`, payload)
      } else {
        await http.post('/admin/series', payload)
      }
    },
    onSuccess: () => {
      toast.success(editing ? 'Đã cập nhật Series' : 'Đã tạo Series mới')
      setIsFormOpen(false)
      queryClient.invalidateQueries({ queryKey: ['admin-series'] })
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Lưu Series thất bại')
    },
  })

  const approveMutation = useMutation({
    mutationFn: async (id: string) => {
      await http.put(`/admin/series/${id}`, {
        status: 'active',
        isOfficial: true,
      })
    },
    onSuccess: () => {
      toast.success('Đã duyệt Series')
      queryClient.invalidateQueries({ queryKey: ['admin-series'] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await http.delete(`/admin/series/${id}`)
    },
    onSuccess: () => {
      toast.success('Đã xóa Series')
      queryClient.invalidateQueries({ queryKey: ['admin-series'] })
    },
  })

  const mergeMutation = useMutation({
    mutationFn: async () => {
      if (!mergeSource || !mergeTargetId) return
      await http.post(`/admin/series/${mergeSource.id}/merge`, {
        targetId: mergeTargetId,
      })
    },
    onSuccess: () => {
      toast.success('Đã gộp Series thành công')
      setMergeSource(null)
      setMergeTargetId('')
      queryClient.invalidateQueries({ queryKey: ['admin-series'] })
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Gộp Series thất bại')
    },
  })

  return (
    <Main className='space-y-6'>
      <PageHeader
        title='Quản lý Series / Tác phẩm'
        description='Duyệt, biên tập ảnh poster (3:4), banner và gộp các Series trùng lặp từ cộng đồng.'
        actions={
          <Button onClick={openCreate} size='sm' className='gap-1.5 rounded-md'>
            <Plus className='size-4' />
            <span>Thêm Series</span>
          </Button>
        }
      />

      <div className='flex flex-col gap-3 sm:flex-row sm:items-center'>
        <div className='relative flex-1 sm:max-w-sm'>
          <Search className='text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2' />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder='Tìm tên Series, alias...'
            className='rounded-md pl-9'
          />
        </div>

        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className='w-full rounded-md sm:w-44'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value='all'>Tất cả trạng thái</SelectItem>
            <SelectItem value='pending'>Chờ duyệt (Pending)</SelectItem>
            <SelectItem value='active'>Hoạt động (Active)</SelectItem>
            <SelectItem value='banned'>Bị cấm (Banned)</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className='border-border bg-card overflow-x-auto rounded-xl border'>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Series</TableHead>
              <TableHead>Loại</TableHead>
              <TableHead>Trạng thái</TableHead>
              <TableHead className='text-right'>Nhân vật</TableHead>
              <TableHead className='text-right'>Albums</TableHead>
              <TableHead className='text-right'>Thao tác</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className='py-10 text-center text-sm'>
                  Đang tải...
                </TableCell>
              </TableRow>
            ) : seriesList.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className='text-muted-foreground py-10 text-center text-sm'
                >
                  Chưa có Series nào phù hợp.
                </TableCell>
              </TableRow>
            ) : (
              seriesList.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <div className='flex items-center gap-3'>
                      <div className='bg-muted h-12 w-9 shrink-0 overflow-hidden rounded-md border'>
                        {row.posterUrl ? (
                          <img
                            src={row.posterUrl}
                            alt={row.name}
                            className='h-full w-full object-cover'
                          />
                        ) : (
                          <div className='text-muted-foreground flex h-full w-full items-center justify-center text-xs font-bold'>
                            {row.name.slice(0, 1).toUpperCase()}
                          </div>
                        )}
                      </div>
                      <div className='min-w-0'>
                        <div className='flex items-center gap-1.5 font-semibold'>
                          <span className='truncate'>{row.name}</span>
                          {row.isOfficial && (
                            <BadgeCheck className='size-4 shrink-0 text-sky-500' />
                          )}
                        </div>
                        <div className='text-muted-foreground truncate text-xs'>
                          /{row.slug}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className='text-xs uppercase'>
                    {row.mediaType}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant='outline'
                      className={`rounded-md text-xs ${STATUS_BADGE[row.status] || ''}`}
                    >
                      {row.status}
                    </Badge>
                  </TableCell>
                  <TableCell className='text-right tabular-nums'>
                    {row.charactersCount}
                  </TableCell>
                  <TableCell className='text-right tabular-nums'>
                    {row.postsCount}
                  </TableCell>
                  <TableCell className='text-right'>
                    <div className='inline-flex items-center gap-1'>
                      {row.status === 'pending' && (
                        <Button
                          size='icon-sm'
                          variant='ghost'
                          title='Duyệt nhanh'
                          onClick={() => approveMutation.mutate(row.id)}
                        >
                          <CheckCircle2 className='size-4 text-emerald-500' />
                        </Button>
                      )}
                      <Button
                        size='icon-sm'
                        variant='ghost'
                        title='Chỉnh sửa'
                        onClick={() => openEdit(row)}
                      >
                        <Pencil className='size-4' />
                      </Button>
                      <Button
                        size='icon-sm'
                        variant='ghost'
                        title='Gộp vào Series khác'
                        onClick={() => {
                          setMergeSource(row)
                          setMergeTargetId('')
                        }}
                      >
                        <GitMerge className='size-4' />
                      </Button>
                      <Button
                        size='icon-sm'
                        variant='ghost'
                        title='Xóa'
                        onClick={() => deleteMutation.mutate(row.id)}
                      >
                        <Trash2 className='size-4 text-rose-500' />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Create / Edit Dialog */}
      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className='max-h-[90vh] overflow-y-auto rounded-xl sm:max-w-lg'>
          <DialogHeader>
            <DialogTitle>
              {editing
                ? `Chỉnh sửa Series: ${editing.name}`
                : 'Thêm Series mới'}
            </DialogTitle>
          </DialogHeader>

          <div className='space-y-4 py-2'>
            <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
              <div className='space-y-1.5'>
                <Label>Tên chuẩn</Label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder='VD: Zenless Zone Zero'
                  className='rounded-md'
                />
              </div>
              <div className='space-y-1.5'>
                <Label>Slug (tùy chọn)</Label>
                <Input
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder='zenless-zone-zero'
                  className='rounded-md'
                />
              </div>
            </div>

            <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
              <div className='space-y-1.5'>
                <Label>Loại tác phẩm</Label>
                <Select value={mediaType} onValueChange={setMediaType}>
                  <SelectTrigger className='rounded-md'>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='anime'>Anime</SelectItem>
                    <SelectItem value='game'>Game</SelectItem>
                    <SelectItem value='manga'>Manga</SelectItem>
                    <SelectItem value='vtuber'>VTuber</SelectItem>
                    <SelectItem value='movie'>Movie</SelectItem>
                    <SelectItem value='original'>Original</SelectItem>
                    <SelectItem value='other'>Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className='space-y-1.5'>
                <Label>Trạng thái</Label>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger className='rounded-md'>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='active'>Active</SelectItem>
                    <SelectItem value='pending'>Pending</SelectItem>
                    <SelectItem value='banned'>Banned</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className='space-y-1.5'>
              <Label>Poster URL (khung dọc 3:4)</Label>
              <Input
                value={posterUrl}
                onChange={(e) => setPosterUrl(e.target.value)}
                placeholder='https://...'
                className='rounded-md'
              />
            </div>

            <div className='space-y-1.5'>
              <Label>Banner URL (khung ngang 16:9)</Label>
              <Input
                value={bannerUrl}
                onChange={(e) => setBannerUrl(e.target.value)}
                placeholder='https://...'
                className='rounded-md'
              />
            </div>

            <div className='space-y-1.5'>
              <Label>Tên gọi khác / Aliases (cách nhau bằng dấu phẩy)</Label>
              <Input
                value={aliasesText}
                onChange={(e) => setAliasesText(e.target.value)}
                placeholder='ZZZ, Zenless'
                className='rounded-md'
              />
            </div>

            <div className='space-y-1.5'>
              <Label>Tóm tắt (Tiếng Việt)</Label>
              <Textarea
                value={viSummary}
                onChange={(e) => setViSummary(e.target.value)}
                rows={2}
                className='rounded-md'
              />
            </div>

            <div className='space-y-1.5'>
              <Label>Summary (English)</Label>
              <Textarea
                value={enSummary}
                onChange={(e) => setEnSummary(e.target.value)}
                rows={2}
                className='rounded-md'
              />
            </div>

            <div className='flex items-center justify-between rounded-md border p-3'>
              <Label className='cursor-pointer'>Chính thức (Official)</Label>
              <Switch checked={isOfficial} onCheckedChange={setIsOfficial} />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant='outline'
              onClick={() => setIsFormOpen(false)}
              className='rounded-md'
            >
              Hủy
            </Button>
            <Button
              onClick={() => saveMutation.mutate()}
              disabled={!name.trim() || saveMutation.isPending}
              className='rounded-md'
            >
              Lưu
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Merge Dialog */}
      <Dialog
        open={Boolean(mergeSource)}
        onOpenChange={(open) => !open && setMergeSource(null)}
      >
        <DialogContent className='rounded-xl sm:max-w-md'>
          <DialogHeader>
            <DialogTitle>Gộp Series: {mergeSource?.name}</DialogTitle>
          </DialogHeader>
          <div className='space-y-3 py-2'>
            <p className='text-muted-foreground text-sm'>
              Chọn Series chuẩn để chuyển toàn bộ album và nhân vật sang, sau đó
              lưu tên cũ làm alias:
            </p>
            <Select value={mergeTargetId} onValueChange={setMergeTargetId}>
              <SelectTrigger className='rounded-md'>
                <SelectValue placeholder='Chọn Series đích...' />
              </SelectTrigger>
              <SelectContent>
                {seriesList
                  .filter((s) => s.id !== mergeSource?.id)
                  .map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name} ({s.status})
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button
              variant='outline'
              onClick={() => setMergeSource(null)}
              className='rounded-md'
            >
              Hủy
            </Button>
            <Button
              onClick={() => mergeMutation.mutate()}
              disabled={!mergeTargetId || mergeMutation.isPending}
              className='rounded-md'
            >
              Xác nhận gộp
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Main>
  )
}
