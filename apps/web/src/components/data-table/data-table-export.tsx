'use client'

import * as React from 'react'
import type { ReactTable, RowData } from '@tanstack/react-table'
import i18n from '@/i18n'
import { cn } from 'cn'
import { Download, FileCode, FileSpreadsheet } from 'lucide-react'
import { toast } from 'sonner'
import type { DataTableFeatures } from '@/lib/data-table-features'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  exportTableData,
  type ExportFormat,
  type ExportMode,
} from './data-table-export.helper'

export interface DataTableExportProps<TData extends RowData> {
  table: ReactTable<DataTableFeatures, TData, unknown>
  filename?: string
  align?: 'start' | 'center' | 'end'
  className?: string
  disabled?: boolean
}

export function DataTableExport<TData extends RowData>({
  table,
  filename = 'table-export',
  align = 'end',
  className,
  disabled = false,
}: DataTableExportProps<TData>) {
  return (
    <table.Subscribe
      selector={(state) => ({
        filteredCount: table.getFilteredRowModel().rows.length,
        selectedCount: Object.values(state.rowSelection || {}).filter(Boolean)
          .length,
      })}
    >
      {({ selectedCount, filteredCount }) => (
        <DataTableExportContent
          table={table}
          filename={filename}
          align={align}
          className={className}
          disabled={disabled}
          selectedCount={selectedCount}
          filteredCount={filteredCount}
        />
      )}
    </table.Subscribe>
  )
}

interface DataTableExportContentProps<TData extends RowData> {
  table: ReactTable<DataTableFeatures, TData, unknown>
  filename: string
  align: 'start' | 'center' | 'end'
  className?: string
  disabled: boolean
  selectedCount: number
  filteredCount: number
}

function DataTableExportContent<TData extends RowData>({
  table,
  filename,
  align,
  className,
  disabled,
  selectedCount,
  filteredCount,
}: DataTableExportContentProps<TData>) {
  const handleExport = React.useCallback(
    (format: ExportFormat, mode: ExportMode) => {
      try {
        const result = exportTableData(table, {
          filename,
          format,
          mode,
        })

        if (result.rowCount === 0) {
          toast.warning('No data available to export in the selected range')
          return
        }

        toast.success(
          `Exported ${result.rowCount} records to ${result.filename}`
        )
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : 'Failed to export table data'
        )
      }
    },
    [filename, table]
  )

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          aria-label='Export table data'
          variant='outline'
          size='sm'
          className={cn('h-8 font-normal', className)}
          disabled={disabled || filteredCount === 0}
        >
          <Download
            className='text-muted-foreground mr-1.5 size-4'
            aria-hidden='true'
          />
          <span>{i18n.t('dataTable.export')}</span>
          {selectedCount > 0 && (
            <Badge
              variant='secondary'
              className='ml-1.5 px-1.5 py-0 text-[10px] font-semibold'
            >
              {selectedCount}
            </Badge>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className='w-56'>
        <DropdownMenuGroup>
          <DropdownMenuLabel className='text-muted-foreground text-xs font-semibold tracking-wider uppercase'>
            {i18n.t('dataTable.csv_excel')}
          </DropdownMenuLabel>
          <DropdownMenuItem
            disabled={selectedCount === 0}
            onClick={() => handleExport('csv', 'selected')}
            className='flex items-center justify-between text-xs'
          >
            <span className='flex items-center gap-2'>
              <FileSpreadsheet
                className='text-muted-foreground size-3.5'
                aria-hidden='true'
              />
              <span>
                {i18n.t('dataTable.selected')} ({selectedCount})
              </span>
            </span>
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => handleExport('csv', 'filtered')}
            className='flex items-center justify-between text-xs'
          >
            <span className='flex items-center gap-2'>
              <FileSpreadsheet
                className='text-muted-foreground size-3.5'
                aria-hidden='true'
              />
              <span>All filtered ({filteredCount})</span>
            </span>
          </DropdownMenuItem>
        </DropdownMenuGroup>

        <DropdownMenuSeparator />

        <DropdownMenuGroup>
          <DropdownMenuLabel className='text-muted-foreground text-xs font-semibold tracking-wider uppercase'>
            {i18n.t('dataTable.json_format')}
          </DropdownMenuLabel>
          <DropdownMenuItem
            disabled={selectedCount === 0}
            onClick={() => handleExport('json', 'selected')}
            className='flex items-center justify-between text-xs'
          >
            <span className='flex items-center gap-2'>
              <FileCode
                className='text-muted-foreground size-3.5'
                aria-hidden='true'
              />
              <span>
                {i18n.t('dataTable.selected')} ({selectedCount})
              </span>
            </span>
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => handleExport('json', 'filtered')}
            className='flex items-center justify-between text-xs'
          >
            <span className='flex items-center gap-2'>
              <FileCode
                className='text-muted-foreground size-3.5'
                aria-hidden='true'
              />
              <span>All filtered ({filteredCount})</span>
            </span>
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
