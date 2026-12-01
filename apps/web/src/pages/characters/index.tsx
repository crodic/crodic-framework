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

interface CharacterRow {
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

interface CharacterDetail extends CharacterRow {
  translations?: {
    vi?: { name?: string; summary?: string; wiki?: string }
    en?: { name?: string; summary?: string; wiki?: string }
  }
  aliases?: string[]
}

interface SeriesOption {
  id: string
  name: string
}

const STATUS_BADGE: Record<string, string> = {
  active: 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30',
  pending: 'bg-amber-500/15 text-amber-600 border-amber-500/30',
  banned: 'bg-rose-500/15 text-rose-600 border-rose-500/30',
  merged: 'bg-slate-500/15 text-slate-500 border-slate-500/30',
}

export function PageCharactersOverview() {
  const queryClient = useQueryClient()
  useBreadcrumb([{ title: 'Quản lý Nhân vật' }])

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [editing, setEditing] = useState<CharacterDetail | null>(null)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [mergeSource, setMergeSource] = useState<CharacterRow | null>(null)
  const [mergeTargetId, setMergeTargetId] = useState('')

  // Form state
  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [seriesId, setSeriesId] = useState<string>('none')
  const [avatarUrl, setAvatarUrl] = useState('')
  const [bannerUrl, setBannerUrl] = useState('')
  const [status, setStatus] = useState('active')
  const [isOfficial, setIsOfficial] = useState(true)
  const [aliasesText, setAliasesText] = useState('')
  const [viSummary, setViSummary] = useState('')
  const [enSummary, setEnSummary] = useState('')

  const { data: characters = [], isLoading } = useQuery({
    queryKey: ['admin-characters', search, statusFilter],
    queryFn: async () => {
      const params: Record<string, any> = { limit: 100, sort: '-createdAt' }
      if (search.trim()) params['filter[search]'] = search.trim()
      if (statusFilter !== 'all') params['filter[status]'] = statusFilter
      const res = await http.get('/admin/characters', { params })
      return (res.data?.data ?? []) as CharacterRow[]
    },
  })

  const { data: seriesOptions = [] } = useQuery({
    queryKey: ['admin-series-options'],
    queryFn: async () => {
      const res = await http.get('/admin/series', {
        params: { limit: 200, sort: 'name' },
      })
      return (res.data?.data ?? []) as SeriesOption[]
    },
  })

  const openCreate = () => {
    setEditing(null)
    setName('')
    setSlug('')
    setSeriesId('none')
    setAvatarUrl('')
    setBannerUrl('')
    setStatus('active')
    setIsOfficial(true)
    setAliasesText('')
    setViSummary('')
    setEnSummary('')
    setIsFormOpen(true)
  }

  const openEdit = async (row: CharacterRow) => {
    try {
      const res = await http.get(`/admin/characters/${row.id}`)
      const detail = res.data as CharacterDetail
      setEditing(detail)
      setName(detail.name)
      setSlug(detail.slug)
      setSeriesId(detail.seriesId || 'none')
      setAvatarUrl(detail.avatarUrl || '')
      setBannerUrl(detail.bannerUrl || '')
      setStatus(detail.status)
      setIsOfficial(detail.isOfficial)
      setAliasesText((detail.aliases || []).join(', '))
      setViSummary(detail.translations?.vi?.summary || '')
      setEnSummary(detail.translations?.en?.summary || '')
      setIsFormOpen(true)
    } catch {
      toast.error('Không thể tải chi tiết Nhân vật')
    }
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: name.trim(),
        slug: slug.trim() || undefined,
        seriesId: seriesId === 'none' ? null : seriesId,
        avatarUrl: avatarUrl.trim() || undefined,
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
        await http.put(`/admin/characters/${editing.id}`, payload)
      } else {
        await http.post('/admin/characters', payload)
      }
    },
    onSuccess: () => {
      toast.success(editing ? 'Đã cập nhật Nhân vật' : 'Đã tạo Nhân vật mới')
      setIsFormOpen(false)
      queryClient.invalidateQueries({ queryKey: ['admin-characters'] })
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Lưu Nhân vật thất bại')
    },
  })

  const approveMutation = useMutation({
    mutationFn: async (id: string) => {
      await http.put(`/admin/characters/${id}`, {
        status: 'active',
        isOfficial: true,
      })
    },
    onSuccess: () => {
      toast.success('Đã duyệt Nhân vật')
      queryClient.invalidateQueries({ queryKey: ['admin-characters'] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await http.delete(`/admin/characters/${id}`)
    },
    onSuccess: () => {
      toast.success('Đã xóa Nhân vật')
      queryClient.invalidateQueries({ queryKey: ['admin-characters'] })
    },
  })

  const mergeMutation = useMutation({
    mutationFn: async () => {
      if (!mergeSource || !mergeTargetId) return
      await http.post(`/admin/characters/${mergeSource.id}/merge`, {
        targetId: mergeTargetId,
      })
    },
    onSuccess: () => {
      toast.success('Đã gộp Nhân vật thành công')
      setMergeSource(null)
      setMergeTargetId('')
      queryClient.invalidateQueries({ queryKey: ['admin-characters'] })
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Gộp Nhân vật thất bại')
    },
  })

  return (
    <Main className='space-y-6'>
      <PageHeader
        title='Quản lý Nhân vật (Characters)'
        description='Duyệt nhân vật mới từ cộng đồng, gắn Series cha, cập nhật ảnh đại diện dọc (3:4) và gộp bản ghi trùng.'
        actions={
          <Button onClick={openCreate} size='sm' className='gap-1.5 rounded-md'>
            <Plus className='size-4' />
            <span>Thêm Nhân vật</span>
          </Button>
        }
      />

      <div className='flex flex-col gap-3 sm:flex-row sm:items-center'>
        <div className='relative flex-1 sm:max-w-sm'>
          <Search className='text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2' />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder='Tìm tên nhân vật, series...'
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
              <TableHead>Nhân vật</TableHead>
              <TableHead>Series</TableHead>
              <TableHead>Trạng thái</TableHead>
              <TableHead className='text-right'>Albums</TableHead>
              <TableHead className='text-right'>Cosplayers</TableHead>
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
            ) : characters.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className='text-muted-foreground py-10 text-center text-sm'
                >
                  Chưa có nhân vật nào phù hợp.
                </TableCell>
              </TableRow>
            ) : (
              characters.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <div className='flex items-center gap-3'>
                      <div className='bg-muted h-12 w-9 shrink-0 overflow-hidden rounded-md border'>
                        {row.avatarUrl ? (
                          <img
                            src={row.avatarUrl}
                            alt={row.name}
                            className='h-full w-full object-cover object-top'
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
                  <TableCell className='text-sm'>
                    {row.series?.name || (
                      <span className='text-muted-foreground text-xs'>—</span>
                    )}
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
                    {row.postsCount}
                  </TableCell>
                  <TableCell className='text-right tabular-nums'>
                    {row.cosplayersCount}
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
                        title='Gộp vào nhân vật khác'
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
                ? `Chỉnh sửa nhân vật: ${editing.name}`
                : 'Thêm Nhân vật mới'}
            </DialogTitle>
          </DialogHeader>

          <div className='space-y-4 py-2'>
            <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
              <div className='space-y-1.5'>
                <Label>Tên nhân vật</Label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder='VD: Yixuan'
                  className='rounded-md'
                />
              </div>
              <div className='space-y-1.5'>
                <Label>Slug (tùy chọn)</Label>
                <Input
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder='yixuan'
                  className='rounded-md'
                />
              </div>
            </div>

            <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
              <div className='space-y-1.5'>
                <Label>Series cha</Label>
                <Select value={seriesId} onValueChange={setSeriesId}>
                  <SelectTrigger className='rounded-md'>
                    <SelectValue placeholder='Chọn Series...' />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='none'>Không thuộc Series</SelectItem>
                    {seriesOptions.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                      </SelectItem>
                    ))}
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
              <Label>Avatar URL (khung dọc 3:4)</Label>
              <Input
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder='https://...'
                className='rounded-md'
              />
            </div>

            <div className='space-y-1.5'>
              <Label>Banner URL (tùy chọn, 16:9)</Label>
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
                placeholder='Yi Xuan, Shifu'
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
            <DialogTitle>Gộp Nhân vật: {mergeSource?.name}</DialogTitle>
          </DialogHeader>
          <div className='space-y-3 py-2'>
            <p className='text-muted-foreground text-sm'>
              Chọn Nhân vật chuẩn để chuyển toàn bộ album & portfolio sang, sau
              đó lưu tên cũ làm alias:
            </p>
            <Select value={mergeTargetId} onValueChange={setMergeTargetId}>
              <SelectTrigger className='rounded-md'>
                <SelectValue placeholder='Chọn Nhân vật đích...' />
              </SelectTrigger>
              <SelectContent>
                {characters
                  .filter((c) => c.id !== mergeSource?.id)
                  .map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name} {c.series ? `(${c.series.name})` : ''}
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
