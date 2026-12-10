'use client'

import * as React from 'react'
import {
  type Column,
  type RowData,
  type SortDirection,
  type SortingState,
  Subscribe,
} from '@tanstack/react-table'
import i18n from '@/i18n'
import { cn } from 'cn'
import { ChevronDown, ChevronUp, ChevronsUpDown, EyeOff } from 'lucide-react'
import type { DataTableFeatures } from '@/lib/data-table-features'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

interface DataTableColumnHeaderProps<
  TData extends RowData,
  TValue,
> extends React.ComponentProps<typeof DropdownMenuTrigger> {
  column: Column<DataTableFeatures, TData, TValue>
  label: string
}

export function DataTableColumnHeader<TData extends RowData, TValue>({
  column,
  label,
  className,
  ...props
}: DataTableColumnHeaderProps<TData, TValue>) {
  if (!column.getCanSort() && !column.getCanHide()) {
    return <div className={cn(className)}>{label}</div>
  }

  return (
    <Subscribe
      source={column.table.store}
      selector={(state) => ({
        isVisible: state.columnVisibility[column.id] !== false,
        sortDirection: getSortDirection(state.sorting, column.id),
      })}
    >
      {(headerState) => (
        <DataTableColumnHeaderMenu
          column={column}
          label={label}
          className={className}
          isVisible={headerState.isVisible}
          sortDirection={headerState.sortDirection}
          {...props}
        />
      )}
    </Subscribe>
  )
}

interface DataTableColumnHeaderMenuProps<
  TData extends RowData,
  TValue,
> extends DataTableColumnHeaderProps<TData, TValue> {
  isVisible: boolean
  sortDirection: SortDirection | 'none'
}

function DataTableColumnHeaderMenu<TData extends RowData, TValue>({
  column,
  label,
  className,
  isVisible,
  sortDirection,
  ...props
}: DataTableColumnHeaderMenuProps<TData, TValue>) {
  function onSortDirectionChange(direction: SortDirection) {
    if (sortDirection === direction) {
      column.clearSorting()
      return
    }

    column.toggleSorting(direction === 'desc', true)
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          'hover:bg-accent focus:ring-ring data-[state=open]:bg-accent [&_svg]:text-muted-foreground -ms-1.5 flex h-8 items-center gap-1.5 rounded-md px-2 py-1.5 focus:ring-1 focus:outline-none rtl:flex-row-reverse [&_svg]:size-4 [&_svg]:shrink-0',
          className
        )}
        {...props}
      >
        {label}
        {column.getCanSort() &&
          (sortDirection === 'desc' ? (
            <ChevronDown />
          ) : sortDirection === 'asc' ? (
            <ChevronUp />
          ) : (
            <ChevronsUpDown />
          ))}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align='start'
        className='data-closed:fill-mode-forwards w-28'
      >
        {column.getCanSort() && (
          <>
            <DropdownMenuCheckboxItem
              className='[&_svg]:text-muted-foreground relative pr-8 pl-2 [&>span:first-child]:right-2 [&>span:first-child]:left-auto'
              checked={sortDirection === 'asc'}
              onClick={() => onSortDirectionChange('asc')}
            >
              <ChevronUp />
              {i18n.t('dataTable.asc')}
            </DropdownMenuCheckboxItem>
            <DropdownMenuCheckboxItem
              className='[&_svg]:text-muted-foreground relative pr-8 pl-2 [&>span:first-child]:right-2 [&>span:first-child]:left-auto'
              checked={sortDirection === 'desc'}
              onClick={() => onSortDirectionChange('desc')}
            >
              <ChevronDown />
              {i18n.t('dataTable.desc')}
            </DropdownMenuCheckboxItem>
          </>
        )}
        {column.getCanHide() && (
          <DropdownMenuItem
            className='[&_svg]:text-muted-foreground pl-2'
            onClick={() => column.toggleVisibility(false)}
          >
            <EyeOff />
            {i18n.t('dataTable.hide')}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function getSortDirection(
  sorting: SortingState,
  columnId: string
): SortDirection | 'none' {
  const sort = sorting.find((sort) => sort.id === columnId)
  if (!sort) return 'none'
  return sort.desc ? 'desc' : 'asc'
}
