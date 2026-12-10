'use client'

import * as React from 'react'
import { type Column, type RowData, Subscribe } from '@tanstack/react-table'
import { useVirtualizer } from '@tanstack/react-virtual'
import { Loader2, PlusCircle, XCircle } from 'lucide-react'
import type { DataTableFeatures } from '@/lib/data-table-features'
import type {
  AsyncSelectFetchParams,
  AsyncSelectResponse,
  FilterOption,
} from '@/lib/data-table-types'
import { cn } from '@/lib/utils'
import { useDebouncedCallback } from '@/hooks/use-debounced-callback'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Separator } from '@/components/ui/separator'
import { DataTableFilterIndicator } from './data-table-filter-indicator'

export interface DataTableAsyncSelectFilterProps<
  TData extends RowData,
  TValue = unknown,
> {
  column?: Column<DataTableFeatures, TData, TValue>
  title?: string
  multiple?: boolean
  limit?: number
  searchKey?: string
  className?: string
  compact?: boolean
  fetchOptions?: (
    params: AsyncSelectFetchParams
  ) => Promise<AsyncSelectResponse>
}

export function DataTableAsyncSelectFilter<
  TData extends RowData,
  TValue = unknown,
>({ column, ...props }: DataTableAsyncSelectFilterProps<TData, TValue>) {
  if (!column) {
    return <DataTableAsyncSelectFilterImpl column={column} {...props} />
  }

  return (
    <Subscribe
      source={column.table.atoms.columnFilters}
      selector={() => column.getFilterValue()}
    >
      {(filterValue) => (
        <DataTableAsyncSelectFilterImpl
          column={column}
          columnFilterValue={filterValue}
          {...props}
        />
      )}
    </Subscribe>
  )
}

interface DataTableAsyncSelectFilterImplProps<
  TData extends RowData,
  TValue = unknown,
> extends DataTableAsyncSelectFilterProps<TData, TValue> {
  columnFilterValue?: unknown
}

function DataTableAsyncSelectFilterImpl<
  TData extends RowData,
  TValue = unknown,
>({
  column,
  title = column?.columnDef.meta?.label ?? column?.id,
  multiple = false,
  limit = 20,
  searchKey = 'search',
  className,
  compact = false,
  fetchOptions,
  columnFilterValue,
}: DataTableAsyncSelectFilterImplProps<TData, TValue>) {
  const [open, setOpen] = React.useState(false)

  const selectedValues = React.useMemo(() => {
    if (Array.isArray(columnFilterValue)) {
      return new Set(columnFilterValue.map(String))
    }
    if (
      columnFilterValue !== undefined &&
      columnFilterValue !== null &&
      columnFilterValue !== ''
    ) {
      return new Set([String(columnFilterValue)])
    }
    return new Set<string>()
  }, [columnFilterValue])

  const onReset = React.useCallback(
    (event?: React.MouseEvent) => {
      event?.stopPropagation()
      event?.preventDefault()
      column?.setFilterValue(undefined)
      setOpen(false)
    },
    [column]
  )

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <div
          className={cn(
            'bg-background dark:border-input dark:bg-input/30 inline-flex h-9 items-center rounded-md border shadow-xs',
            className
          )}
        >
          {selectedValues.size > 0 && (
            <Button
              type='button'
              variant='ghost'
              size='icon'
              className='size-8 shrink-0 rounded-r-none'
              aria-label={`Clear ${title ?? 'filter'}`}
              onClick={onReset}
            >
              <XCircle
                className='text-muted-foreground size-4'
                aria-hidden='true'
              />
            </Button>
          )}
          <PopoverTrigger asChild>
            <Button
              type='button'
              variant='ghost'
              className={cn(
                'h-full px-3',
                selectedValues.size > 0 && 'rounded-l-none'
              )}
              aria-label={title}
            >
              {selectedValues.size === 0 && (
                <PlusCircle
                  className='text-muted-foreground size-4'
                  aria-hidden='true'
                />
              )}
              {(!compact || selectedValues.size === 0) && <span>{title}</span>}
              {selectedValues.size > 0 && (
                <>
                  {!compact && (
                    <Separator orientation='vertical' className='mx-2 h-4' />
                  )}
                  <Badge
                    variant='secondary'
                    className='px-1.5 py-0 font-mono text-xs'
                  >
                    {selectedValues.size}
                  </Badge>
                </>
              )}
            </Button>
          </PopoverTrigger>
        </div>
      </PopoverAnchor>

      <PopoverContent className='w-64 p-0' align='start'>
        {open && (
          <DataTableAsyncSelectContent
            column={column}
            title={title}
            multiple={multiple}
            limit={limit}
            searchKey={searchKey}
            fetchOptions={fetchOptions}
            selectedValues={selectedValues}
            onClose={() => setOpen(false)}
            onReset={onReset}
          />
        )}
      </PopoverContent>
    </Popover>
  )
}

interface DataTableAsyncSelectContentProps<
  TData extends RowData,
  TValue = unknown,
> {
  column?: Column<DataTableFeatures, TData, TValue>
  title?: string
  multiple?: boolean
  limit?: number
  searchKey?: string
  fetchOptions?: (
    params: AsyncSelectFetchParams
  ) => Promise<AsyncSelectResponse>
  selectedValues: Set<string>
  onClose: () => void
  onReset: (event?: React.MouseEvent) => void
}

function DataTableAsyncSelectContent<TData extends RowData, TValue = unknown>({
  column,
  title,
  multiple,
  limit = 20,
  searchKey = 'search',
  fetchOptions,
  selectedValues,
  onClose,
  onReset,
}: DataTableAsyncSelectContentProps<TData, TValue>) {
  const [search, setSearch] = React.useState('')
  const [debouncedSearch, setDebouncedSearch] = React.useState('')
  const [options, setOptions] = React.useState<FilterOption[]>([])
  const [page, setPage] = React.useState(1)
  const [isLoading, setIsLoading] = React.useState(false)
  const [isFetchingNextPage, setIsFetchingNextPage] = React.useState(false)
  const [hasNextPage, setHasNextPage] = React.useState(true)
  const [scrollElement, setScrollElement] =
    React.useState<HTMLDivElement | null>(null)

  const updateDebouncedSearch = useDebouncedCallback((val: string) => {
    setDebouncedSearch(val)
  }, 300)

  const handleSearchChange = (value: string) => {
    setSearch(value)
    updateDebouncedSearch(value)
  }

  const requestVersion = React.useRef(0)
  const requestController = React.useRef<AbortController | null>(null)
  const fetchingNextPage = React.useRef(false)
  const fetchOptionsRef = React.useRef(fetchOptions)
  fetchOptionsRef.current = fetchOptions

  // Fetch initial page on mount or search change
  React.useEffect(() => {
    if (!fetchOptionsRef.current) return

    const version = ++requestVersion.current
    const controller = new AbortController()
    requestController.current = controller
    fetchingNextPage.current = false
    setIsFetchingNextPage(false)
    setOptions([])
    setHasNextPage(false)
    setIsLoading(true)
    setPage(1)

    fetchOptionsRef
      .current({
        signal: controller.signal,
        page: 1,
        limit,
        search: debouncedSearch,
        [searchKey]: debouncedSearch,
      })
      .then((res) => {
        if (version !== requestVersion.current) return
        setOptions(res.data)
        setHasNextPage(
          res.data.length >= limit &&
            (res.meta?.totalItems === undefined ||
              res.data.length < res.meta.totalItems)
        )
      })
      .catch((error) => {
        if (version !== requestVersion.current) return
        console.error('Failed to fetch filter options:', error)
        setOptions([])
        setHasNextPage(false)
      })
      .finally(() => {
        if (version === requestVersion.current) setIsLoading(false)
      })

    return () => {
      requestVersion.current++
      controller.abort()
    }
  }, [debouncedSearch, limit, searchKey])

  // Load next page on scroll
  const loadNextPage = React.useCallback(async () => {
    if (
      !fetchOptionsRef.current ||
      fetchingNextPage.current ||
      !hasNextPage ||
      isLoading
    ) {
      return
    }

    fetchingNextPage.current = true
    setIsFetchingNextPage(true)
    const version = requestVersion.current
    const nextPage = page + 1

    try {
      const res = await fetchOptionsRef.current({
        signal: requestController.current?.signal,
        page: nextPage,
        limit,
        search: debouncedSearch,
        [searchKey]: debouncedSearch,
      })

      if (version !== requestVersion.current) return
      const seen = new Set(options.map((option) => option.value))
      const newItems = res.data.filter((item) => !seen.has(item.value))
      const updated = [...options, ...newItems]
      setPage(nextPage)
      setOptions(updated)
      setHasNextPage(
        res.data.length >= limit &&
          (res.meta?.totalItems === undefined ||
            updated.length < res.meta.totalItems)
      )
    } catch (error) {
      if (version !== requestVersion.current) return
      console.error('Failed to fetch next page:', error)
      setHasNextPage(false)
    } finally {
      if (version === requestVersion.current) {
        fetchingNextPage.current = false
        setIsFetchingNextPage(false)
      }
    }
  }, [page, limit, debouncedSearch, searchKey, hasNextPage, isLoading, options])

  // Virtualizer for smooth rendering
  const rowVirtualizer = useVirtualizer({
    count: options.length,
    getScrollElement: () => scrollElement,
    estimateSize: () => 36,
    overscan: 6,
  })

  const virtualItems = rowVirtualizer.getVirtualItems()

  React.useEffect(() => {
    if (!virtualItems.length) return
    const lastItem = virtualItems[virtualItems.length - 1]
    if (
      options.length > 0 &&
      lastItem.index >= options.length - 3 &&
      hasNextPage &&
      !isFetchingNextPage &&
      !isLoading
    ) {
      void loadNextPage()
    }
  }, [
    virtualItems,
    options.length,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
    loadNextPage,
  ])

  const onItemSelect = React.useCallback(
    (option: FilterOption, isSelected: boolean) => {
      if (!column) return

      if (multiple) {
        const newValues = new Set(selectedValues)
        if (isSelected) {
          newValues.delete(option.value)
        } else {
          newValues.add(option.value)
        }
        const values = Array.from(newValues)
        column.setFilterValue(values.length > 0 ? values : undefined)
      } else {
        column.setFilterValue(isSelected ? undefined : option.value)
        onClose()
      }
    },
    [column, multiple, selectedValues, onClose]
  )

  return (
    <Command shouldFilter={false}>
      <CommandInput
        placeholder={title}
        value={search}
        onValueChange={handleSearchChange}
      />

      <CommandList ref={setScrollElement} className='max-h-72 overflow-y-auto'>
        <CommandEmpty>
          {isLoading ? (
            <div className='text-muted-foreground flex flex-col items-center justify-center gap-2 p-4 text-xs'>
              <Loader2 className='size-4 animate-spin' />
              <span>Searching...</span>
            </div>
          ) : (
            <span className='text-muted-foreground p-4 text-xs'>
              No options found.
            </span>
          )}
        </CommandEmpty>

        <CommandGroup>
          <div
            style={{
              height: `${rowVirtualizer.getTotalSize()}px`,
              position: 'relative',
              width: '100%',
            }}
          >
            {virtualItems.map((virtualRow) => {
              const option = options[virtualRow.index]
              if (!option) return null
              const isSelected = selectedValues.has(option.value)
              const Icon = option.icon

              return (
                <CommandItem
                  key={option.value}
                  value={option.value}
                  onSelect={() => onItemSelect(option, isSelected)}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    transform: `translateY(${virtualRow.start}px)`,
                  }}
                  className='flex cursor-pointer items-center gap-2'
                >
                  <DataTableFilterIndicator
                    selected={isSelected}
                    multiple={Boolean(multiple)}
                  />

                  {Icon && (
                    <Icon className='text-muted-foreground size-4 shrink-0' />
                  )}

                  <span className='flex-1 truncate text-sm'>
                    {option.label}
                  </span>

                  {option.count !== undefined && (
                    <span className='text-muted-foreground font-mono text-xs tabular-nums'>
                      {option.count}
                    </span>
                  )}
                </CommandItem>
              )
            })}
          </div>

          {isFetchingNextPage && (
            <div className='text-muted-foreground flex justify-center p-2'>
              <Loader2 className='size-4 animate-spin' />
            </div>
          )}
        </CommandGroup>
      </CommandList>
      {selectedValues.size > 0 && (
        <div className='shrink-0 border-t p-1' data-slot='async-filter-clear'>
          <Button
            type='button'
            variant='ghost'
            size='sm'
            className='w-full justify-center'
            onClick={onReset}
          >
            Clear filters
          </Button>
        </div>
      )}
    </Command>
  )
}
