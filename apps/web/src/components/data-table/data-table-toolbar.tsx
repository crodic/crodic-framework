'use client'

import * as React from 'react'
import {
  type Column,
  type ReactTable,
  type RowData,
  Subscribe,
} from '@tanstack/react-table'
import i18n from '@/i18n'
import { cn } from 'cn'
import { X } from 'lucide-react'
import type { DataTableFeatures } from '@/lib/data-table-features'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DataTableAsyncSelectFilter } from './data-table-async-select-filter'
import { useDataTableFilterMode } from './data-table-context'
import { DataTableDateFilter } from './data-table-date-filter'
import { DataTableExport } from './data-table-export'
import { DataTableFacetedFilter } from './data-table-faceted-filter'
import { DataTableFilterMenu } from './data-table-filter-menu'
import { DataTableSliderFilter } from './data-table-slider-filter'
import { DataTableSortMenu } from './data-table-sort-menu'
import { DataTableViewOptions } from './data-table-view-options'

interface DataTableToolbarProps<
  TData extends RowData,
> extends React.ComponentProps<'div'> {
  table: ReactTable<DataTableFeatures, TData, unknown>
  hideSort?: boolean
  hideExport?: boolean
  exportFilename?: string
  hideViewOptions?: boolean
  enableColumnReorder?: boolean
}

export function DataTableToolbar<TData extends RowData>({
  table,
  children,
  className,
  hideSort = false,
  hideExport = false,
  exportFilename,
  hideViewOptions = false,
  enableColumnReorder = true,
  ...props
}: DataTableToolbarProps<TData>) {
  const filterMode = useDataTableFilterMode()

  return (
    <div
      data-slot='data-table-toolbar'
      className={cn(
        'flex w-full items-start justify-between gap-2 p-1',
        className
      )}
      {...props}
    >
      <div className='flex flex-1 flex-wrap items-center gap-2'>
        {filterMode === 'toolbar' && <DataTableToolbarFilters table={table} />}
        {filterMode === 'menu' && <DataTableFilterMenu table={table} />}
        {!hideSort && <DataTableSortMenu table={table} />}
        {children}
      </div>
      <div className='flex items-center gap-2'>
        {!hideExport && (
          <DataTableExport
            table={table}
            filename={exportFilename}
            align='end'
          />
        )}
        {!hideViewOptions && (
          <DataTableViewOptions
            table={table}
            align='end'
            enableReorder={enableColumnReorder}
          />
        )}
      </div>
    </div>
  )
}

function DataTableToolbarFilters<TData extends RowData>({
  table,
}: {
  table: ReactTable<DataTableFeatures, TData, unknown>
}) {
  const columns = table
    .getAllColumns()
    .filter((column) => column.getCanFilter())

  function onReset() {
    table.resetColumnFilters(true)
    table.resetJoinOperator(true)
  }

  return (
    <>
      {columns.map((column) => (
        <DataTableToolbarFilter key={column.id} column={column} />
      ))}
      <Subscribe
        source={table.atoms.columnFilters}
        selector={(filters) => filters.length > 0}
      >
        {(isFiltered) =>
          isFiltered && (
            <Button
              aria-label={i18n.t('dataTable.reset_filters')}
              variant='outline'
              onClick={onReset}
            >
              <X />
              {i18n.t('dataTable.reset')}
            </Button>
          )
        }
      </Subscribe>
    </>
  )
}

interface DataTableToolbarFilterProps<TData extends RowData> {
  column: Column<DataTableFeatures, TData>
}

function DataTableToolbarFilter<TData extends RowData>({
  column,
}: DataTableToolbarFilterProps<TData>) {
  const columnMeta = column.columnDef.meta
  if (!columnMeta?.variant) return null

  const title = columnMeta.label ?? column.id
  const placeholder = columnMeta.placeholder ?? columnMeta.label

  switch (columnMeta.variant) {
    case 'text':
      return (
        <DataTableFilterInput
          column={column}
          placeholder={placeholder}
          className='w-40 lg:w-56'
        />
      )

    case 'number':
      return (
        <div className='relative'>
          <DataTableFilterInput
            column={column}
            type='number'
            inputMode='numeric'
            placeholder={placeholder}
            className={cn('w-30', columnMeta.unit && 'pe-8')}
          />
          {columnMeta.unit && (
            <span className='bg-accent text-muted-foreground absolute inset-e-0 top-0 bottom-0 flex items-center rounded-e-md px-2 text-sm'>
              {columnMeta.unit}
            </span>
          )}
        </div>
      )

    case 'range':
      return <DataTableSliderFilter column={column} title={title} />

    case 'date':
    case 'dateRange':
      return (
        <DataTableDateFilter
          column={column}
          title={title}
          multiple={columnMeta.variant === 'dateRange'}
        />
      )

    case 'select':
    case 'multiSelect':
      return (
        <DataTableFacetedFilter
          column={column}
          title={title}
          options={columnMeta.options ?? []}
          multiple={columnMeta.variant === 'multiSelect'}
        />
      )

    case 'asyncSelect':
    case 'multiAsyncSelect':
      return (
        <DataTableAsyncSelectFilter
          column={column}
          title={title}
          multiple={columnMeta.variant === 'multiAsyncSelect'}
          fetchOptions={columnMeta.fetchOptions}
          searchKey={columnMeta.searchKey}
        />
      )

    default:
      return null
  }
}

function readFilterInputValue(value: unknown) {
  if (typeof value === 'string' || typeof value === 'number') {
    return String(value)
  }
  if (Array.isArray(value)) return value.map(String).join(',')

  return ''
}

interface DataTableFilterInputProps<
  TData extends RowData,
> extends React.ComponentProps<'input'> {
  column: Column<DataTableFeatures, TData>
}

function DataTableFilterInput<TData extends RowData>({
  column,
  type = 'text',
  className,
  ...props
}: DataTableFilterInputProps<TData>) {
  const Icon = column.columnDef.meta?.icon

  return (
    <Subscribe
      source={column.table.atoms.columnFilters}
      selector={() => column.getFilterValue()}
    >
      {(filterValue) => (
        <div className='relative min-w-0'>
          {Icon && (
            <Icon
              aria-hidden='true'
              data-slot='data-table-filter-input-icon'
              className='text-muted-foreground pointer-events-none absolute start-3 top-1/2 z-10 size-4 -translate-y-1/2'
            />
          )}
          <Input
            type={type}
            className={cn(className, Icon && 'ps-9')}
            {...props}
            value={readFilterInputValue(filterValue)}
            onChange={(event) =>
              column.setFilterValue(event.target.value || undefined)
            }
          />
        </div>
      )}
    </Subscribe>
  )
}
