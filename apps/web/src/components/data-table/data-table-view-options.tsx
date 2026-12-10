'use client'

import * as React from 'react'
import {
  type Column,
  type ReactTable,
  type RowData,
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
import { restrictToVerticalAxis } from '@dnd-kit/modifiers'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { cn } from 'cn'
import { GripVertical, Lock, RotateCcw, Settings2 } from 'lucide-react'
import type { DataTableFeatures } from '@/lib/data-table-features'
import {
  getCanReorderDataTableColumn,
  reorderDataTableColumns,
} from '@/lib/data-table-utils'
import { Button } from '@/components/ui/button'
import { useDirection } from '@/components/ui/direction'
import {
  Faceted,
  FacetedContent,
  FacetedEmpty,
  FacetedGroup,
  FacetedInput,
  FacetedItem,
  FacetedItemIndicator,
  FacetedList,
  FacetedSeparator,
  FacetedTrigger,
} from '@/components/ui/faceted'

interface DataTableViewOptionsProps<
  TData extends RowData,
> extends React.ComponentProps<typeof FacetedContent> {
  table: ReactTable<DataTableFeatures, TData, unknown>
  disabled?: boolean
  enableReorder?: boolean
}

export function DataTableViewOptions<TData extends RowData>({
  table,
  disabled,
  enableReorder = true,
  className,
  ...props
}: DataTableViewOptionsProps<TData>) {
  const dir = useDirection()
  const columns = React.useMemo(
    () =>
      table
        .getAllColumns()
        .filter(
          (column) =>
            typeof column.accessorFn !== 'undefined' &&
            column.id !== 'actions' &&
            column.id !== 'select' &&
            column.id !== '_expand' &&
            column.id !== 'expand'
        ),
    [table]
  )

  const dndId = React.useId()
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 4,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  if (columns.length === 0) return null

  return (
    <table.Subscribe
      selector={(state) => ({
        columnVisibility: state.columnVisibility,
        columnOrder: state.columnOrder,
        columnPinning: state.columnPinning,
      })}
    >
      {({ columnVisibility, columnOrder }) => {
        const orderedColumns =
          columnOrder && columnOrder.length > 0
            ? [...columns].sort((a, b) => {
                const aIndex = columnOrder.indexOf(a.id)
                const bIndex = columnOrder.indexOf(b.id)
                if (aIndex === -1 && bIndex === -1) return 0
                if (aIndex === -1) return 1
                if (bIndex === -1) return -1
                return aIndex - bIndex
              })
            : columns

        const handleDragEnd = (event: DragEndEvent) => {
          const { active, over } = event
          if (!over || active.id === over.id) return

          const leafColumns = table.getAllLeafColumns()
          const reorderableIds = leafColumns
            .filter(getCanReorderDataTableColumn)
            .map((column) => column.id)
          table.setColumnOrder(
            reorderDataTableColumns(
              leafColumns.map((column) => column.id),
              reorderableIds,
              String(active.id),
              String(over.id)
            )
          )
        }

        return (
          <Faceted
            multiple
            value={orderedColumns
              .filter((column) => columnVisibility[column.id] !== false)
              .map((column) => column.id)}
          >
            <FacetedTrigger asChild>
              <Button
                aria-label={i18n.t('dataTable.view_columns')}
                variant='outline'
                className='ms-auto hidden lg:flex'
                disabled={disabled}
              >
                <Settings2 className='text-muted-foreground me-1 size-4' />
                View
              </Button>
            </FacetedTrigger>
            <FacetedContent
              aria-label={i18n.t('dataTable.columns')}
              dir={dir}
              align='center'
              className={cn('w-56', className)}
              {...props}
            >
              <FacetedInput placeholder={i18n.t('dataTable.search_columns')} />
              <FacetedList>
                <FacetedEmpty>
                  {i18n.t('dataTable.no_columns_found')}
                </FacetedEmpty>
                {enableReorder ? (
                  <DndContext
                    id={dndId}
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    modifiers={[restrictToVerticalAxis]}
                    onDragEnd={handleDragEnd}
                    accessibility={{
                      container:
                        typeof document !== 'undefined'
                          ? document.body
                          : undefined,
                    }}
                  >
                    <SortableContext
                      items={orderedColumns
                        .filter(getCanReorderDataTableColumn)
                        .map((c) => c.id)}
                      strategy={verticalListSortingStrategy}
                    >
                      <FacetedGroup>
                        {orderedColumns.map((column) => (
                          <SortableColumnOptionItem
                            key={column.id}
                            column={column}
                            canHide={column.getCanHide()}
                            enableReorder={enableReorder}
                          />
                        ))}
                      </FacetedGroup>
                    </SortableContext>
                  </DndContext>
                ) : (
                  <FacetedGroup>
                    {orderedColumns.map((column) => {
                      const canHide = column.getCanHide()
                      return (
                        <FacetedItem
                          key={column.id}
                          value={column.id}
                          disabled={!canHide}
                          onSelect={() => {
                            if (!canHide) return
                            column.toggleVisibility()
                          }}
                          className={cn(
                            !canHide && 'cursor-not-allowed opacity-60'
                          )}
                        >
                          <span className='truncate'>
                            {column.columnDef.meta?.label ?? column.id}
                          </span>
                          {!canHide ? (
                            <Lock className='text-muted-foreground ms-auto size-3.5 shrink-0' />
                          ) : (
                            <FacetedItemIndicator />
                          )}
                        </FacetedItem>
                      )
                    })}
                  </FacetedGroup>
                )}
                <FacetedSeparator />
                <FacetedGroup>
                  <FacetedItem
                    value='__reset__'
                    onSelect={() => {
                      table.resetColumnVisibility()
                      table.resetColumnOrder()
                    }}
                    className='text-muted-foreground cursor-pointer justify-center text-center text-xs'
                  >
                    <RotateCcw className='me-1.5 size-3.5' />
                    Reset to default
                  </FacetedItem>
                </FacetedGroup>
              </FacetedList>
            </FacetedContent>
          </Faceted>
        )
      }}
    </table.Subscribe>
  )
}

interface SortableColumnOptionItemProps<TData extends RowData> {
  column: Column<DataTableFeatures, TData, unknown>
  canHide: boolean
  enableReorder: boolean
}

function SortableColumnOptionItem<TData extends RowData>({
  column,
  canHide,
  enableReorder,
}: SortableColumnOptionItemProps<TData>) {
  const isReorderable = enableReorder && getCanReorderDataTableColumn(column)
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: column.id,
    disabled: !isReorderable,
  })

  const style: React.CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'group/sortable flex w-full items-center select-none',
        isDragging && 'z-20'
      )}
    >
      {isReorderable ? (
        <span
          {...attributes}
          {...listeners}
          onClick={(e) => e.stopPropagation()}
          className='text-muted-foreground/40 hover:text-foreground cursor-grab touch-none rounded p-1 transition-colors active:cursor-grabbing'
          aria-label={`Drag to reorder ${column.columnDef.meta?.label ?? column.id}`}
        >
          <GripVertical className='size-3.5' />
        </span>
      ) : (
        <div className='w-5 shrink-0' />
      )}
      <FacetedItem
        value={column.id}
        disabled={!canHide}
        onSelect={() => {
          if (!canHide) return
          column.toggleVisibility()
        }}
        className={cn('flex-1', !canHide && 'cursor-not-allowed opacity-60')}
      >
        <span className='truncate'>
          {column.columnDef.meta?.label ?? column.id}
        </span>
        {!canHide ? (
          <Lock className='text-muted-foreground ms-auto size-3.5 shrink-0' />
        ) : (
          <FacetedItemIndicator />
        )}
      </FacetedItem>
    </div>
  )
}
