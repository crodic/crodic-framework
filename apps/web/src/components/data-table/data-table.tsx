'use client'

import * as React from 'react'
import {
  type Cell,
  type ColumnPinningPosition,
  FlexRender,
  type Header,
  type HeaderGroup,
  type ReactTable,
  type Row,
  type RowData,
  Subscribe,
} from '@tanstack/react-table'
import i18n from '@/i18n'
import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  restrictToHorizontalAxis,
  restrictToParentElement,
} from '@dnd-kit/modifiers'
import {
  horizontalListSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Loader2, RotateCcw, SearchX } from 'lucide-react'
import type { DataTableFeatures } from '@/lib/data-table-features'
import {
  getAriaSort,
  getCanReorderDataTableColumn,
  getColumnPinningStyle,
  getColumnSizingStyle,
  getVisibleSelectedRows,
  reorderDataTableColumns,
} from '@/lib/data-table-utils'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { useDirection } from '@/components/ui/direction'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  DataTableColumnFilter,
  DataTableColumnResetFilter,
  type DataTableColumnResetFilterProps,
} from './data-table-column-filter'
import {
  type DataTableFilterMode,
  DataTableFilterModeContext,
} from './data-table-context'
import { DataTablePagination } from './data-table-pagination'

export type { DataTableFilterMode } from './data-table-context'
export { DataTableColumnResetFilter, type DataTableColumnResetFilterProps }

export interface DataTableProps<
  TData extends RowData,
> extends React.ComponentProps<'div'> {
  table: ReactTable<DataTableFeatures, TData, unknown>
  actionBar?: React.ReactNode
  pageSizeOptions?: number[]
  hidePagination?: boolean
  totalRows?: number
  onClickRowAction?: (row: TData) => void
  isFetching?: boolean
  emptyState?: React.ReactNode
  onResetFilters?: () => void
  renderSubRow?: (row: Row<DataTableFeatures, TData>) => React.ReactNode
  subRowClassName?: string
  enableColumnReorder?: boolean
  filterMode?: DataTableFilterMode
}

export function DataTable<TData extends RowData>({
  table,
  actionBar,
  pageSizeOptions,
  hidePagination = false,
  totalRows,
  onClickRowAction,
  isFetching,
  emptyState,
  onResetFilters,
  renderSubRow,
  subRowClassName,
  enableColumnReorder = false,
  filterMode = 'toolbar',
  children,
  className,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  ...props
}: DataTableProps<TData>) {
  const showHeaderFilters = filterMode === 'header'
  const dir = useDirection()
  const rows = table.getRowModel().rows
  const dndId = React.useId()

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  return (
    <DataTableFilterModeContext.Provider value={filterMode}>
      <div
        data-slot='data-table'
        dir={dir}
        className={cn('flex w-full flex-col gap-2.5 overflow-auto', className)}
        {...props}
      >
        {children}
        <div className='relative isolate overflow-hidden rounded-md border'>
          {isFetching && rows.length > 0 && (
            <div className='bg-background/50 absolute inset-0 z-20 flex items-center justify-center backdrop-blur-[1px]'>
              <Loader2
                className='text-muted-foreground size-6 animate-spin'
                aria-hidden='true'
              />
            </div>
          )}
          <table.Subscribe
            selector={(state) => ({
              columnOrder: state.columnOrder,
              columnPinning: state.columnPinning,
            })}
          >
            {() => {
              const leafColumns = table.getAllLeafColumns()
              const reorderableIds = leafColumns
                .filter(getCanReorderDataTableColumn)
                .map((column) => column.id)

              const handleDragEnd = (event: DragEndEvent) => {
                const { active, over } = event
                if (!over || active.id === over.id) return
                const currentOrder = leafColumns.map((column) => column.id)
                table.setColumnOrder(
                  reorderDataTableColumns(
                    currentOrder,
                    reorderableIds,
                    String(active.id),
                    String(over.id)
                  )
                )
              }

              const tableLayout = (
                <DataTableLayout
                  table={table}
                  aria-label={ariaLabel}
                  aria-labelledby={ariaLabelledBy}
                >
                  <DataTableHeader
                    table={table}
                    enableColumnReorder={enableColumnReorder}
                    reorderableIds={reorderableIds}
                    showHeaderFilters={showHeaderFilters}
                  />
                  <DataTableBody
                    table={table}
                    onClickRowAction={onClickRowAction}
                    isFetching={isFetching}
                    emptyState={emptyState}
                    onResetFilters={onResetFilters}
                    renderSubRow={renderSubRow}
                    subRowClassName={subRowClassName}
                    enableColumnReorder={enableColumnReorder}
                    reorderableIds={reorderableIds}
                  />
                </DataTableLayout>
              )

              return enableColumnReorder ? (
                <DndContext
                  id={dndId}
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  modifiers={[
                    restrictToHorizontalAxis,
                    restrictToParentElement,
                  ]}
                  onDragEnd={handleDragEnd}
                  accessibility={{
                    container:
                      typeof document !== 'undefined'
                        ? document.body
                        : undefined,
                  }}
                >
                  {tableLayout}
                </DndContext>
              ) : (
                tableLayout
              )
            }}
          </table.Subscribe>
        </div>
        <div className='flex flex-col gap-2.5'>
          {!hidePagination && (
            <DataTablePagination
              table={table}
              totalRows={totalRows}
              pageSizeOptions={pageSizeOptions}
            />
          )}
          {actionBar ? (
            <DataTableActionBar table={table} actionBar={actionBar} />
          ) : null}
        </div>
      </div>
    </DataTableFilterModeContext.Provider>
  )
}

interface DataTableLayoutProps<TData extends RowData> extends Pick<
  React.ComponentProps<'table'>,
  'aria-label' | 'aria-labelledby'
> {
  table: ReactTable<DataTableFeatures, TData, unknown>
  children: React.ReactNode
}

function DataTableLayout<TData extends RowData>({
  table,
  children,
  ...props
}: DataTableLayoutProps<TData>) {
  return (
    <table.Subscribe
      selector={(state) => ({
        columnOrder: state.columnOrder,
        columnPinning: state.columnPinning,
        columnSizing: state.columnSizing,
        columnVisibility: state.columnVisibility,
      })}
    >
      {() => (
        <Table
          className='table-fixed'
          style={getColumnSizingStyle(table)}
          {...props}
        >
          {children}
        </Table>
      )}
    </table.Subscribe>
  )
}

interface DataTableHeaderProps<TData extends RowData> {
  table: ReactTable<DataTableFeatures, TData, unknown>
  enableColumnReorder?: boolean
  reorderableIds?: string[]
  showHeaderFilters?: boolean
}

function DataTableHeader<TData extends RowData>({
  table,
  enableColumnReorder = false,
  reorderableIds = [],
  showHeaderFilters = false,
}: DataTableHeaderProps<TData>) {
  return (
    <table.Subscribe
      selector={(state) => ({
        columnOrder: state.columnOrder,
        columnPinning: state.columnPinning,
        columnVisibility: state.columnVisibility,
      })}
    >
      {() => (
        <TableHeader>
          {table.getHeaderGroups().map((headerGroup) => (
            <DataTableHeaderGroup
              key={headerGroup.id}
              table={table}
              headerGroup={headerGroup}
              enableColumnReorder={enableColumnReorder}
              reorderableIds={reorderableIds}
              showHeaderFilters={showHeaderFilters}
            />
          ))}
        </TableHeader>
      )}
    </table.Subscribe>
  )
}

export interface DataTableFilterRowProps<TData extends RowData> {
  table: ReactTable<DataTableFeatures, TData, unknown>
}

export function DataTableFilterRow<TData extends RowData>({
  table,
}: DataTableFilterRowProps<TData>) {
  const visibleLeafColumns = table.getVisibleLeafColumns()
  const joinOperator = table.getJoinOperator?.() ?? 'and'

  return (
    <TableRow
      data-slot='data-table-filter-row'
      className='bg-muted/30 hover:bg-muted/30 border-border/60 border-b'
    >
      {visibleLeafColumns.map((column, index) => {
        const isReset = column.columnDef.meta?.variant === 'reset'
        const isSystem =
          (column.id === 'select' ||
            column.id === 'actions' ||
            column.id === '_expand') &&
          !isReset
        const canFilter = !isSystem && column.getCanFilter()
        const pinStyle = getColumnPinningStyle(column)
        const isPinned = column.getIsPinned()

        return (
          <TableHead
            key={`filter-${column.id}`}
            data-pinned={isPinned || undefined}
            style={pinStyle}
            className={cn(
              'p-2 align-middle',
              isPinned && 'bg-muted/95 sticky z-10 backdrop-blur-xs'
            )}
          >
            {isReset ? (
              <div className='flex items-center justify-center'>
                <DataTableColumnResetFilter table={table} column={column} />
              </div>
            ) : canFilter ? (
              <DataTableColumnFilter column={column} />
            ) : index === 0 && joinOperator === 'or' ? (
              <span
                className='font-mono text-[10px] font-semibold text-amber-500 uppercase'
                title='OR mode active'
              >
                OR
              </span>
            ) : null}
          </TableHead>
        )
      })}
    </TableRow>
  )
}

interface DataTableHeaderGroupProps<TData extends RowData> {
  table: ReactTable<DataTableFeatures, TData, unknown>
  headerGroup: HeaderGroup<DataTableFeatures, TData>
  showHeaderFilters?: boolean
  enableColumnReorder?: boolean
  reorderableIds?: string[]
}

function DataTableHeaderGroup<TData extends RowData>({
  table: _table,
  headerGroup,
  showHeaderFilters = false,
  enableColumnReorder,
  reorderableIds = [],
}: DataTableHeaderGroupProps<TData>) {
  if (!enableColumnReorder) {
    return (
      <TableRow className='group/row'>
        {headerGroup.headers.map((header) => (
          <DataTableHeadCell
            key={header.id}
            header={header}
            pinned={header.column.getIsPinned()}
            showHeaderFilters={showHeaderFilters}
          />
        ))}
      </TableRow>
    )
  }

  return (
    <TableRow className='group/row'>
      <SortableContext
        items={reorderableIds}
        strategy={horizontalListSortingStrategy}
      >
        {headerGroup.headers.map((header) => {
          const isReorderable = reorderableIds.includes(header.column.id)

          if (!isReorderable) {
            return (
              <DataTableHeadCell
                key={header.id}
                header={header}
                pinned={header.column.getIsPinned()}
                showHeaderFilters={showHeaderFilters}
              />
            )
          }

          return (
            <DraggableDataTableHeadCell
              key={header.id}
              header={header}
              pinned={header.column.getIsPinned()}
              showHeaderFilters={showHeaderFilters}
            />
          )
        })}
      </SortableContext>
    </TableRow>
  )
}

interface DraggableDataTableHeadCellProps<TData extends RowData> {
  header: Header<DataTableFeatures, TData>
  pinned: ColumnPinningPosition
  showHeaderFilters?: boolean
}

function DraggableDataTableHeadCell<TData extends RowData>({
  header,
  pinned,
  showHeaderFilters = false,
}: DraggableDataTableHeadCellProps<TData>) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: header.column.id,
  })

  const style: React.CSSProperties = {
    ...getColumnPinningStyle(header.column),
    transform: CSS.Translate.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
    zIndex: isDragging ? 30 : undefined,
  }

  return (
    <Subscribe
      source={header.column.table.atoms.sorting}
      selector={(sorting) => getAriaSort(sorting, header.column.id)}
    >
      {(ariaSort) => (
        <TableHead
          ref={setNodeRef}
          aria-sort={ariaSort}
          colSpan={header.colSpan}
          className={cn(
            getCellClassName(pinned),
            showHeaderFilters && 'h-auto py-1.5 align-top',
            'hover:bg-muted/40 cursor-grab transition-colors select-none active:cursor-grabbing',
            isDragging && 'bg-muted/80 ring-primary/20 shadow-md ring-2'
          )}
          style={style}
          {...(!showHeaderFilters ? { ...attributes, ...listeners } : {})}
        >
          <DataTableHeadContent
            header={header}
            showHeaderFilters={showHeaderFilters}
            dragHandleProps={
              showHeaderFilters ? { ...attributes, ...listeners } : undefined
            }
          />
        </TableHead>
      )}
    </Subscribe>
  )
}

interface DataTableHeadCellProps<TData extends RowData> {
  header: Header<DataTableFeatures, TData>
  pinned: ColumnPinningPosition
  showHeaderFilters?: boolean
}

function DataTableHeadCell<TData extends RowData>({
  header,
  pinned,
  showHeaderFilters = false,
}: DataTableHeadCellProps<TData>) {
  return (
    <Subscribe
      source={header.column.table.atoms.sorting}
      selector={(sorting) => getAriaSort(sorting, header.column.id)}
    >
      {(ariaSort) => (
        <TableHead
          aria-sort={ariaSort}
          colSpan={header.colSpan}
          className={cn(
            getCellClassName(pinned),
            showHeaderFilters && 'h-auto py-1.5 align-top'
          )}
          style={getColumnPinningStyle(header.column)}
        >
          <DataTableHeadContent
            header={header}
            showHeaderFilters={showHeaderFilters}
          />
        </TableHead>
      )}
    </Subscribe>
  )
}

function DataTableHeadContent<TData extends RowData>({
  header,
  showHeaderFilters,
  dragHandleProps,
}: {
  header: Header<DataTableFeatures, TData>
  showHeaderFilters: boolean
  dragHandleProps?: React.HTMLAttributes<HTMLDivElement>
}) {
  const title = header.isPlaceholder ? null : <FlexRender header={header} />

  if (!showHeaderFilters) {
    return title
  }

  const column = header.column
  const isLeaf = header.subHeaders.length === 0
  const isReset = column.columnDef.meta?.variant === 'reset'
  const isSystem = ['select', 'actions', '_expand'].includes(column.id)

  return (
    <div className='flex min-w-0 flex-col gap-1'>
      <div className='flex h-8 min-w-0 items-center' {...dragHandleProps}>
        {title}
      </div>
      {isLeaf && (
        <div
          data-slot='data-table-header-filter'
          className='flex h-8 min-w-0 items-center font-normal'
        >
          {isReset || (!isSystem && column.getCanFilter()) ? (
            <DataTableColumnFilter column={column} className='h-8 max-w-full' />
          ) : column.getIsFirstColumn() &&
            column.table.getJoinOperator?.() === 'or' ? (
            <span
              className='text-muted-foreground text-xs font-medium'
              title='OR mode active'
            >
              OR
            </span>
          ) : null}
        </div>
      )}
    </div>
  )
}

interface DataTableBodyProps<TData extends RowData> {
  table: ReactTable<DataTableFeatures, TData, unknown>
  onClickRowAction?: (row: TData) => void
  isFetching?: boolean
  emptyState?: React.ReactNode
  onResetFilters?: () => void
  renderSubRow?: (row: Row<DataTableFeatures, TData>) => React.ReactNode
  subRowClassName?: string
  enableColumnReorder?: boolean
  reorderableIds?: string[]
}

function DataTableBody<TData extends RowData>({
  table,
  onClickRowAction,
  isFetching,
  emptyState,
  onResetFilters,
  renderSubRow,
  subRowClassName,
  enableColumnReorder = false,
  reorderableIds = [],
}: DataTableBodyProps<TData>) {
  const rows = table.getRowModel().rows

  if (isFetching && !rows.length) {
    return (
      <TableBody>
        <TableRow>
          <TableCell
            colSpan={table.getVisibleLeafColumns().length || 1}
            className='h-48 text-center'
          >
            <div className='text-muted-foreground flex flex-col items-center justify-center gap-2'>
              <Loader2 className='size-6 animate-spin' aria-hidden='true' />
              <span className='text-sm'>Loading data...</span>
            </div>
          </TableCell>
        </TableRow>
      </TableBody>
    )
  }

  if (!rows.length) {
    return (
      <Subscribe source={table.atoms.columnVisibility}>
        {() => (
          <TableBody>
            <TableRow>
              <TableCell
                colSpan={table.getVisibleLeafColumns().length || 1}
                className='p-0 text-center'
              >
                <DataTableEmptyState
                  table={table}
                  emptyState={emptyState}
                  onResetFilters={onResetFilters}
                />
              </TableCell>
            </TableRow>
          </TableBody>
        )}
      </Subscribe>
    )
  }

  return (
    <TableBody>
      {rows.map((row) => (
        <DataTableRow
          key={row.id}
          row={row}
          onClickRowAction={onClickRowAction}
          renderSubRow={renderSubRow}
          subRowClassName={subRowClassName}
          enableColumnReorder={enableColumnReorder}
          reorderableIds={reorderableIds}
        />
      ))}
    </TableBody>
  )
}

interface DataTableRowProps<TData extends RowData> {
  row: Row<DataTableFeatures, TData>
  onClickRowAction?: (row: TData) => void
  renderSubRow?: (row: Row<DataTableFeatures, TData>) => React.ReactNode
  subRowClassName?: string
  enableColumnReorder?: boolean
  reorderableIds?: string[]
}

const DataTableRow = React.memo(DataTableRowImpl) as typeof DataTableRowImpl

function DataTableRowImpl<TData extends RowData>({
  row,
  onClickRowAction,
  renderSubRow,
  subRowClassName,
  enableColumnReorder = false,
  reorderableIds = [],
}: DataTableRowProps<TData>) {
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

        return {
          columnOrder: state.columnOrder,
          columnPinning: state.columnPinning,
          columnVisibility: state.columnVisibility,
          isSelected: state.rowSelection[row.id] === true,
          isExpanded,
        }
      }}
    >
      {({ isSelected, isExpanded }) => {
        const visibleCells = row.getVisibleCells()

        const cellsContent = visibleCells.map((cell) => {
          const isReorderable =
            enableColumnReorder && reorderableIds.includes(cell.column.id)

          if (!isReorderable) {
            return (
              <DataTableCell
                key={cell.id}
                cell={cell}
                pinned={cell.column.getIsPinned()}
                onClickRowAction={onClickRowAction}
              />
            )
          }

          return (
            <DraggableDataTableCell
              key={cell.id}
              cell={cell}
              pinned={cell.column.getIsPinned()}
              onClickRowAction={onClickRowAction}
            />
          )
        })

        return (
          <>
            <TableRow
              data-state={isSelected ? 'selected' : undefined}
              data-expanded={isExpanded ? 'true' : undefined}
              className={cn(
                'group/row',
                onClickRowAction &&
                  'focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-[-2px]'
              )}
              tabIndex={onClickRowAction ? 0 : undefined}
              aria-label={onClickRowAction ? 'Open row' : undefined}
              aria-keyshortcuts={onClickRowAction ? 'Enter Space' : undefined}
              onKeyDown={
                onClickRowAction
                  ? (event) => {
                      if (
                        event.target !== event.currentTarget ||
                        isInteractiveTarget(event.target)
                      ) {
                        return
                      }

                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault()
                        onClickRowAction(row.original)
                      }
                    }
                  : undefined
              }
            >
              {enableColumnReorder ? (
                <SortableContext
                  items={reorderableIds}
                  strategy={horizontalListSortingStrategy}
                >
                  {cellsContent}
                </SortableContext>
              ) : (
                cellsContent
              )}
            </TableRow>
            {renderSubRow && isExpanded && (
              <TableRow className='hover:bg-transparent'>
                <TableCell
                  colSpan={visibleCells.length}
                  className={cn(
                    'bg-muted/30 whitespace-normal',
                    subRowClassName
                  )}
                >
                  {renderSubRow(row)}
                </TableCell>
              </TableRow>
            )}
          </>
        )
      }}
    </Subscribe>
  )
}

interface DraggableDataTableCellProps<TData extends RowData> {
  cell: Cell<DataTableFeatures, TData>
  pinned: ColumnPinningPosition
  onClickRowAction?: (row: TData) => void
}

function DraggableDataTableCell<TData extends RowData>({
  cell,
  pinned,
  onClickRowAction,
}: DraggableDataTableCellProps<TData>) {
  const { setNodeRef, transform, transition, isDragging } = useSortable({
    id: cell.column.id,
  })

  const isInteractiveColumn =
    cell.column.id.includes('actions') ||
    cell.column.id.includes('select') ||
    cell.column.id.includes('expand')

  const isClickable = Boolean(onClickRowAction) && !isInteractiveColumn

  const style: React.CSSProperties = {
    ...getColumnPinningStyle(cell.column),
    transform: CSS.Translate.toString(transform),
    transition,
    opacity: isDragging ? 0.7 : 1,
    position: 'relative',
    zIndex: isDragging ? 20 : undefined,
  }

  return (
    <TableCell
      ref={setNodeRef}
      className={cn(
        getCellClassName(pinned),
        isClickable && 'cursor-pointer',
        isDragging && 'bg-muted/50'
      )}
      style={style}
      onClick={
        isClickable
          ? (event) => {
              if (!isInteractiveTarget(event.target)) {
                onClickRowAction?.(cell.row.original)
              }
            }
          : undefined
      }
    >
      <FlexRender cell={cell} />
    </TableCell>
  )
}

interface DataTableCellProps<TData extends RowData> {
  cell: Cell<DataTableFeatures, TData>
  pinned: ColumnPinningPosition
  onClickRowAction?: (row: TData) => void
}

const DataTableCell = React.memo(DataTableCellImpl) as typeof DataTableCellImpl

function DataTableCellImpl<TData extends RowData>({
  cell,
  pinned,
  onClickRowAction,
}: DataTableCellProps<TData>) {
  const isInteractiveColumn =
    cell.column.id.includes('actions') ||
    cell.column.id.includes('select') ||
    cell.column.id.includes('expand')

  const isClickable = Boolean(onClickRowAction) && !isInteractiveColumn

  return (
    <TableCell
      className={cn(getCellClassName(pinned), isClickable && 'cursor-pointer')}
      style={getColumnPinningStyle(cell.column)}
      onClick={
        isClickable
          ? (event) => {
              if (!isInteractiveTarget(event.target)) {
                onClickRowAction?.(cell.row.original)
              }
            }
          : undefined
      }
    >
      <FlexRender cell={cell} />
    </TableCell>
  )
}

interface DataTableActionBarProps<TData extends RowData> {
  table: ReactTable<DataTableFeatures, TData, unknown>
  actionBar: React.ReactNode
}

function DataTableActionBar<TData extends RowData>({
  table,
  actionBar,
}: DataTableActionBarProps<TData>) {
  return (
    <table.Subscribe selector={() => getVisibleSelectedRows(table).length > 0}>
      {(hasVisibleSelectedRows) => (hasVisibleSelectedRows ? actionBar : null)}
    </table.Subscribe>
  )
}

interface DataTableEmptyStateProps<TData extends RowData> {
  table: ReactTable<DataTableFeatures, TData, unknown>
  emptyState?: React.ReactNode
  onResetFilters?: () => void
}

export function DataTableEmptyState<TData extends RowData>({
  table,
  emptyState,
  onResetFilters,
}: DataTableEmptyStateProps<TData>) {
  if (emptyState) {
    return <>{emptyState}</>
  }

  return (
    <Subscribe
      source={table.store}
      selector={(state) => {
        const columnFilters = (
          state as unknown as { columnFilters?: unknown[] }
        ).columnFilters
        const globalFilter = (state as unknown as { globalFilter?: unknown })
          .globalFilter
        return (columnFilters?.length ?? 0) > 0 || Boolean(globalFilter)
      }}
    >
      {(hasActiveFilters) => (
        <Empty className='border-0 py-12'>
          <EmptyMedia variant='icon'>
            <SearchX
              className='text-muted-foreground size-5'
              aria-hidden='true'
            />
          </EmptyMedia>
          <EmptyHeader>
            <EmptyTitle>{i18n.t('dataTable.no_results_found')}</EmptyTitle>
            <EmptyDescription>
              {hasActiveFilters
                ? i18n.t('dataTable.common.noResultsFilteredDesc')
                : i18n.t('dataTable.common.noResultsEmptyDesc')}
            </EmptyDescription>
          </EmptyHeader>
          {hasActiveFilters && (
            <EmptyContent>
              <Button
                variant='outline'
                size='sm'
                onClick={() => {
                  table.resetColumnFilters(true)
                  ;(
                    table as unknown as {
                      resetGlobalFilter?: (defaultState?: boolean) => void
                    }
                  ).resetGlobalFilter?.(true)
                  ;(
                    table as unknown as {
                      resetJoinOperator?: (defaultState?: boolean) => void
                    }
                  ).resetJoinOperator?.(true)
                  onResetFilters?.()
                }}
              >
                <RotateCcw className='mr-1.5 size-3.5' aria-hidden='true' />
                {i18n.t('dataTable.clear_filters')}
              </Button>
            </EmptyContent>
          )}
        </Empty>
      )}
    </Subscribe>
  )
}

function getCellClassName(pinned: ColumnPinningPosition) {
  return pinned
    ? 'overflow-hidden bg-background transition-colors group-hover/row:bg-[color-mix(in_srgb,var(--muted)_50%,var(--background))] group-has-aria-expanded/row:bg-[color-mix(in_srgb,var(--muted)_50%,var(--background))] group-data-[expanded=true]/row:bg-[color-mix(in_srgb,var(--muted)_50%,var(--background))] group-data-[state=selected]/row:bg-muted'
    : 'overflow-hidden'
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    Boolean(
      target.closest(
        'a, button, input, select, textarea, [role="button"], [role="checkbox"], [contenteditable="true"], [data-row-action-ignore]'
      )
    )
  )
}
