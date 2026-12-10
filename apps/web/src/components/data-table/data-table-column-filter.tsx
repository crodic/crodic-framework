'use client'

import * as React from 'react'
import { type Column, type RowData, Subscribe } from '@tanstack/react-table'
import i18n from '@/i18n'
import { cn } from 'cn'
import { X } from 'lucide-react'
import type { DataTableFeatures } from '@/lib/data-table-features'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DataTableAsyncSelectFilter } from './data-table-async-select-filter'
import { DataTableDateFilter } from './data-table-date-filter'
import { DataTableFacetedFilter } from './data-table-faceted-filter'
import { DataTableSliderFilter } from './data-table-slider-filter'

interface DataTableColumnFilterProps<TData extends RowData> {
  column: Column<DataTableFeatures, TData>
  className?: string
}

export function DataTableColumnFilter<TData extends RowData>({
  column,
  className,
}: DataTableColumnFilterProps<TData>) {
  const columnMeta = column.columnDef.meta
  if (!columnMeta?.variant) {
    return null
  }

  if (columnMeta.variant === 'reset') {
    return (
      <DataTableColumnResetFilter
        table={column.table}
        column={column}
        className={className}
      />
    )
  }

  if (!column.getCanFilter()) {
    return null
  }

  return <DataTableColumnStandardFilter column={column} className={className} />
}

export interface DataTableColumnResetFilterProps<TData extends RowData> {
  table: Column<DataTableFeatures, TData>['table']
  column?: Column<DataTableFeatures, TData>
  className?: string
}

export function DataTableColumnResetFilter<TData extends RowData>({
  table,
  column,
  className,
}: DataTableColumnResetFilterProps<TData>) {
  const label = column?.columnDef.meta?.label ?? i18n.t('dataTable.reset')

  return (
    <Subscribe
      source={table.atoms.columnFilters}
      selector={(filters) => (filters?.length ?? 0) > 0}
    >
      {(hasFilters) => (
        <Button
          type='button'
          variant='outline'
          size='sm'
          disabled={!hasFilters}
          onClick={() => table.resetColumnFilters(true)}
          className={cn(
            'text-muted-foreground hover:text-foreground transition-opacity disabled:pointer-events-none disabled:opacity-30',
            'h-8 gap-1.5 px-2',
            className
          )}
          title='Reset all filters'
          aria-label='Reset all filters'
        >
          <X className='size-3.5 shrink-0' />
          <span className='truncate'>{label}</span>
        </Button>
      )}
    </Subscribe>
  )
}

function DataTableColumnStandardFilter<TData extends RowData>({
  column,
  className,
}: {
  column: Column<DataTableFeatures, TData>
  className?: string
}) {
  const columnMeta = column.columnDef.meta
  if (!columnMeta?.variant) return null

  const title = columnMeta.label ?? column.id
  const placeholder = columnMeta.placeholder ?? columnMeta.label ?? title

  switch (columnMeta.variant) {
    case 'text':
      return (
        <DataTableColumnTextInput
          column={column}
          placeholder={placeholder}
          className={className}
        />
      )

    case 'number':
      return (
        <DataTableColumnNumberInput
          column={column}
          placeholder={placeholder}
          unit={columnMeta.unit}
          className={className}
        />
      )

    case 'range':
      return (
        <DataTableSliderFilter
          column={column}
          title={placeholder}
          compact={true}
          className={className}
        />
      )

    case 'date':
    case 'dateRange':
      return (
        <DataTableDateFilter
          column={column}
          title={placeholder}
          multiple={columnMeta.variant === 'dateRange'}
          compact={true}
          className={className}
        />
      )

    case 'select':
    case 'multiSelect':
      return (
        <DataTableFacetedFilter
          column={column}
          title={placeholder}
          options={columnMeta.options ?? []}
          multiple={columnMeta.variant === 'multiSelect'}
          compact={true}
          className={className}
        />
      )

    case 'asyncSelect':
    case 'multiAsyncSelect':
      return (
        <DataTableAsyncSelectFilter
          column={column}
          title={placeholder}
          multiple={columnMeta.variant === 'multiAsyncSelect'}
          fetchOptions={columnMeta.fetchOptions}
          searchKey={columnMeta.searchKey}
          className={className}
        />
      )

    case 'reset':
      return (
        <DataTableColumnResetFilter
          table={column.table}
          column={column}
          className={className}
        />
      )

    default:
      return null
  }
}

function DataTableColumnTextInput<TData extends RowData>({
  column,
  placeholder,
  className,
}: {
  column: Column<DataTableFeatures, TData>
  placeholder?: string
  className?: string
}) {
  const Icon = column.columnDef.meta?.icon
  const value = column.getFilterValue()
  const [localValue, setLocalValue] = React.useState(String(value ?? ''))

  React.useEffect(() => {
    setLocalValue(String(value ?? ''))
  }, [value])

  const onChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value
    setLocalValue(next)
    column.setFilterValue(next || undefined)
  }

  const onClear = () => {
    setLocalValue('')
    column.setFilterValue(undefined)
  }

  return (
    <div className='relative flex w-full items-center'>
      {Icon && (
        <Icon
          aria-hidden='true'
          className='text-muted-foreground pointer-events-none absolute start-2 z-10 size-4'
        />
      )}
      <Input
        value={localValue}
        onChange={onChange}
        placeholder={placeholder ? `Filter ${placeholder}...` : 'Filter...'}
        className={cn('w-full pe-7', Icon && 'ps-8', className)}
      />
      {localValue ? (
        <button
          type='button'
          onClick={onClear}
          aria-label={i18n.t('dataTable.clear_filter')}
          className='text-muted-foreground hover:text-foreground absolute right-1.5'
        >
          <X className='size-3' />
        </button>
      ) : null}
    </div>
  )
}

function DataTableColumnNumberInput<TData extends RowData>({
  column,
  placeholder,
  unit,
  className,
}: {
  column: Column<DataTableFeatures, TData>
  placeholder?: string
  unit?: string
  className?: string
}) {
  const Icon = column.columnDef.meta?.icon
  const value = column.getFilterValue()
  const [localValue, setLocalValue] = React.useState(String(value ?? ''))

  React.useEffect(() => {
    setLocalValue(String(value ?? ''))
  }, [value])

  const onChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value
    setLocalValue(next)
    column.setFilterValue(next !== '' ? Number(next) : undefined)
  }

  const onClear = () => {
    setLocalValue('')
    column.setFilterValue(undefined)
  }

  return (
    <div className='relative flex w-full items-center'>
      {Icon && (
        <Icon
          aria-hidden='true'
          className='text-muted-foreground pointer-events-none absolute start-2 z-10 size-4'
        />
      )}
      <Input
        type='number'
        inputMode='numeric'
        value={localValue}
        onChange={onChange}
        placeholder={placeholder ? `Filter ${placeholder}...` : 'Filter...'}
        className={cn('w-full pe-7', Icon && 'ps-8', className)}
      />
      {unit ? (
        <span className='text-muted-foreground pointer-events-none absolute right-1.5 text-[11px]'>
          {unit}
        </span>
      ) : localValue ? (
        <button
          type='button'
          onClick={onClear}
          aria-label={i18n.t('dataTable.clear_filter')}
          className='text-muted-foreground hover:text-foreground absolute right-1.5'
        >
          <X className='size-3' />
        </button>
      ) : null}
    </div>
  )
}
