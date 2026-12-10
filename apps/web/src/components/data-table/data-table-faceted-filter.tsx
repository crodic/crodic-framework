'use client'

import type * as React from 'react'
import { type Column, type RowData, Subscribe } from '@tanstack/react-table'
import { cn } from 'cn'
import { PlusCircle, XCircle } from 'lucide-react'
import type { DataTableFeatures } from '@/lib/data-table-features'
import type { FilterOption } from '@/lib/data-table-types'
import { Button } from '@/components/ui/button'
import { useDirection } from '@/components/ui/direction'
import {
  Faceted,
  FacetedBadge,
  FacetedBadgeList,
  FacetedClear,
  FacetedContent,
  FacetedEmpty,
  FacetedGroup,
  FacetedInput,
  FacetedItem,
  FacetedList,
  FacetedTrigger,
  FacetedValue,
} from '@/components/ui/faceted'
import { Separator } from '@/components/ui/separator'
import { DataTableFilterIndicator } from './data-table-filter-indicator'

export interface DataTableFacetedFilterProps<
  TData extends RowData,
  TValue = unknown,
> {
  column?: Column<DataTableFeatures, TData, TValue>
  title?: string
  options: FilterOption[]
  multiple?: boolean
  className?: string
  compact?: boolean
}

export function DataTableFacetedFilter<TData extends RowData, TValue>({
  column,
  ...props
}: DataTableFacetedFilterProps<TData, TValue>) {
  if (!column) {
    return <DataTableFacetedFilterContent column={column} {...props} />
  }

  return (
    <Subscribe
      source={column.table.atoms.columnFilters}
      selector={() => column.getFilterValue()}
    >
      {(filterValue) => (
        <DataTableFacetedFilterContent
          column={column}
          columnFilterValue={filterValue}
          {...props}
        />
      )}
    </Subscribe>
  )
}

interface DataTableFacetedFilterContentProps<
  TData extends RowData,
  TValue,
> extends DataTableFacetedFilterProps<TData, TValue> {
  columnFilterValue?: unknown
}

function DataTableFacetedFilterContent<TData extends RowData, TValue>({
  column,
  title = column?.columnDef.meta?.label ?? column?.id,
  options,
  multiple = false,
  className,
  compact = false,
  columnFilterValue,
}: DataTableFacetedFilterContentProps<TData, TValue>) {
  const dir = useDirection()
  const selectedValues = Array.isArray(columnFilterValue)
    ? columnFilterValue.filter(
        (value): value is string => typeof value === 'string'
      )
    : []
  const hasSelection = selectedValues.length > 0

  function onValueChange(value: string | string[] | undefined) {
    const values = Array.isArray(value) ? value : value ? [value] : []
    column?.setFilterValue(values.length > 0 ? values : undefined)
  }

  function onReset(event?: React.MouseEvent) {
    event?.stopPropagation()
    column?.setFilterValue(undefined)
  }

  return (
    <Faceted
      value={multiple ? selectedValues : selectedValues[0]}
      onValueChange={onValueChange}
      items={options}
      multiple={multiple}
    >
      <FacetedTrigger asChild>
        <Button variant='outline' className={cn(className)}>
          {hasSelection ? (
            <span
              aria-hidden='true'
              className='rounded-sm opacity-70 transition-opacity hover:opacity-100'
              onClick={onReset}
            >
              <XCircle />
            </span>
          ) : (
            <PlusCircle />
          )}
          {(!compact || !hasSelection) && <span>{title}</span>}
          {hasSelection && (
            <>
              {!compact && (
                <Separator
                  orientation='vertical'
                  className='mx-0.5 data-vertical:h-4 data-vertical:self-center'
                />
              )}
              <FacetedValue>
                {(selected) => (
                  <FacetedBadgeList>
                    {selected.length > (compact ? 1 : 2) ? (
                      <FacetedBadge>{selected.length} selected</FacetedBadge>
                    ) : (
                      selected.map((item) => (
                        <FacetedBadge key={item.value}>
                          <span className='truncate'>{item.label}</span>
                        </FacetedBadge>
                      ))
                    )}
                  </FacetedBadgeList>
                )}
              </FacetedValue>
            </>
          )}
        </Button>
      </FacetedTrigger>
      <FacetedContent aria-label={`${title} filter`} dir={dir} className='w-50'>
        <FacetedInput placeholder={title} />
        <FacetedList className='max-h-full'>
          <FacetedEmpty>No results found.</FacetedEmpty>
          <FacetedGroup className='max-h-75 scroll-py-1 overflow-x-hidden overflow-y-auto'>
            {options.map((option) => (
              <FacetedItem key={option.value} value={option.value}>
                <DataTableFilterIndicator
                  selected={selectedValues.includes(option.value)}
                  multiple={multiple}
                />
                {option.icon && <option.icon />}
                <span className='flex-1 truncate'>{option.label}</span>
                {option.count !== undefined && (
                  <span className='text-muted-foreground ml-auto font-mono text-xs tabular-nums'>
                    {option.count}
                  </span>
                )}
              </FacetedItem>
            ))}
          </FacetedGroup>
          <FacetedClear>Clear filters</FacetedClear>
        </FacetedList>
      </FacetedContent>
    </Faceted>
  )
}
