'use client'

import * as React from 'react'
import {
  type ColumnDef,
  type Row,
  type RowData,
  Subscribe,
} from '@tanstack/react-table'
import { ChevronRight } from 'lucide-react'
import type { DataTableFeatures } from '@/lib/data-table-features'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

interface GetDataTableExpandColumnOptions<TData extends RowData> extends Omit<
  Partial<ColumnDef<DataTableFeatures, TData>>,
  'id' | 'header' | 'cell'
> {
  header?: ColumnDef<DataTableFeatures, TData>['header']
}

export function getDataTableExpandColumn<TData extends RowData>({
  size = 40,
  enableHiding = false,
  enableSorting = false,
  header = () => null,
  ...props
}: GetDataTableExpandColumnOptions<TData> = {}): ColumnDef<
  DataTableFeatures,
  TData
> {
  return {
    id: 'expand',
    header,
    cell: ({ row }) => <DataTableExpandCell row={row} />,
    size,
    enableHiding,
    enableSorting,
    ...props,
  }
}

export function DataTableExpandCell<TData extends RowData>({
  row,
}: {
  row: Row<DataTableFeatures, TData>
}) {
  return (
    <Subscribe
      source={row.table.store}
      selector={(state) => {
        const expanded = (state as unknown as { expanded?: unknown }).expanded
        const isExpanded =
          expanded === true ||
          (typeof expanded === 'object' &&
            expanded !== null &&
            Boolean((expanded as Record<string, boolean>)[row.id]))
        const canExpand = row.getCanExpand()
        return { isExpanded, canExpand }
      }}
    >
      {({ isExpanded, canExpand }) => (
        <Button
          type='button'
          variant='ghost'
          size='icon'
          className='size-8'
          disabled={!canExpand}
          aria-label={isExpanded ? 'Collapse row' : 'Expand row'}
          onClick={(event) => {
            event.stopPropagation()
            row.toggleExpanded()
          }}
        >
          <ChevronRight
            className={cn(
              'size-4 transition-transform',
              isExpanded && 'rotate-90'
            )}
          />
        </Button>
      )}
    </Subscribe>
  )
}

export function DataTableExpandingCell<TData extends RowData>({
  row,
  children,
  className,
}: {
  row: Row<DataTableFeatures, TData>
  children: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn('flex min-w-0 items-center gap-2', className)}
      style={{ paddingInlineStart: `${row.depth * 1.5}rem` }}
    >
      <Subscribe
        source={row.table.store}
        selector={(state) => {
          const expanded = (state as unknown as { expanded?: unknown }).expanded
          const isExpanded =
            expanded === true ||
            (typeof expanded === 'object' &&
              expanded !== null &&
              Boolean((expanded as Record<string, boolean>)[row.id]))
          const canExpand = row.getCanExpand()
          return { isExpanded, canExpand }
        }}
      >
        {({ isExpanded, canExpand }) =>
          canExpand ? (
            <Button
              type='button'
              variant='ghost'
              size='icon'
              className='size-7 shrink-0'
              aria-label={isExpanded ? 'Collapse row' : 'Expand row'}
              onClick={(event) => {
                event.stopPropagation()
                row.toggleExpanded()
              }}
            >
              <ChevronRight
                className={cn(
                  'size-4 transition-transform',
                  isExpanded && 'rotate-90'
                )}
              />
            </Button>
          ) : (
            <span className='size-7 shrink-0' />
          )
        }
      </Subscribe>
      <div className='min-w-0 flex-1'>{children}</div>
    </div>
  )
}
