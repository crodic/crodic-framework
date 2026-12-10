import type {
  Column,
  ColumnDef,
  ColumnFilter,
  ColumnVisibilityState,
  RowData,
  SortingState,
  Table,
} from '@tanstack/react-table'
import type { DataTableFeatures } from '@/lib/data-table-features'
import type {
  ColumnFilterItem,
  FilterOperator,
  FilterOperatorOption,
  FilterVariant,
} from '@/lib/data-table-types'
import { formatDate } from '@/lib/format'

/** Resolve IDs with the same precedence as TanStack's constructColumn. */
export function getDataTableColumnId<TData extends RowData>(
  column: ColumnDef<DataTableFeatures, TData>
) {
  return (
    column.id ??
    ('accessorKey' in column && column.accessorKey !== undefined
      ? String(column.accessorKey).split('.').join('_')
      : typeof column.header === 'string'
        ? column.header
        : undefined)
  )
}

export function getDataTableLeafColumnDefs<TData extends RowData>(
  columns: readonly ColumnDef<DataTableFeatures, TData>[]
): ColumnDef<DataTableFeatures, TData>[] {
  return columns.flatMap((column) =>
    'columns' in column && column.columns?.length
      ? getDataTableLeafColumnDefs(column.columns)
      : [column]
  )
}

/** Ignore removed columns, malformed storage values, and hidden locked columns. */
export function getDataTableColumnVisibility<TData extends RowData>(
  columns: readonly ColumnDef<DataTableFeatures, TData>[],
  visibility: unknown,
  enableHiding = true
): ColumnVisibilityState {
  const saved =
    typeof visibility === 'object' && visibility !== null
      ? (visibility as Record<string, unknown>)
      : {}
  return Object.fromEntries(
    columns.flatMap((column) => {
      const id = getDataTableColumnId(column)
      if (id === undefined) return []
      if (!enableHiding || column.enableHiding === false) return [[id, true]]
      return typeof saved[id] === 'boolean' ? [[id, saved[id]]] : []
    })
  )
}

export function getCanReorderDataTableColumn<TData extends RowData>(
  column: Column<DataTableFeatures, TData, unknown>
) {
  return (
    !column.getIsPinned() &&
    !['select', 'actions', 'expand', '_expand'].includes(column.id) &&
    !column.columnDef.meta?.disableReorder
  )
}

/** Move only reorderable columns, preserving every locked column's position. */
export function reorderDataTableColumns(
  order: string[],
  reorderableIds: string[],
  activeId: string,
  overId: string
) {
  const allowed = new Set(reorderableIds)
  const movable = order.filter((id) => allowed.has(id))
  const from = movable.indexOf(activeId)
  const to = movable.indexOf(overId)
  if (from === -1 || to === -1) return order
  movable.splice(to, 0, movable.splice(from, 1)[0])
  let index = 0
  return order.map((id) => (allowed.has(id) ? movable[index++] : id))
}

export const FILTER_VARIANTS = [
  'text',
  'number',
  'range',
  'date',
  'dateRange',
  'boolean',
  'select',
  'multiSelect',
  'asyncSelect',
  'multiAsyncSelect',
  'reset',
] as const

export const FILTER_OPERATORS = {
  eq: 'eq',
  gt: 'gt',
  gte: 'gte',
  iLike: 'ilike',
  inArray: 'in',
  isBetween: 'between',
  isEmpty: 'is.empty',
  isNotEmpty: 'not.is.empty',
  isRelativeToToday: 'rel',
  lt: 'lt',
  lte: 'lte',
  ne: 'neq',
  notILike: 'not.ilike',
  notInArray: 'not.in',
} as const

export const JOIN_OPERATORS = ['and', 'or'] as const

export const SORT_ORDERS = [
  { label: 'Asc', value: 'asc' },
  { label: 'Desc', value: 'desc' },
] as const

const TEXT_OPERATORS = [
  { label: 'Contains', value: 'iLike' },
  { label: 'Does not contain', value: 'notILike' },
  { label: 'Is', value: 'eq' },
  { label: 'Is not', value: 'ne' },
  { label: 'Is empty', value: 'isEmpty' },
  { label: 'Is not empty', value: 'isNotEmpty' },
] satisfies FilterOperatorOption[]

const NUMERIC_OPERATORS = [
  { label: 'Is', value: 'eq' },
  { label: 'Is not', value: 'ne' },
  { label: 'Is less than', value: 'lt' },
  { label: 'Is less than or equal to', value: 'lte' },
  { label: 'Is greater than', value: 'gt' },
  { label: 'Is greater than or equal to', value: 'gte' },
  { label: 'Is between', value: 'isBetween' },
  { label: 'Is empty', value: 'isEmpty' },
  { label: 'Is not empty', value: 'isNotEmpty' },
] satisfies FilterOperatorOption[]

const DATE_OPERATORS = [
  { label: 'Is', value: 'eq' },
  { label: 'Is not', value: 'ne' },
  { label: 'Is before', value: 'lt' },
  { label: 'Is after', value: 'gt' },
  { label: 'Is on or before', value: 'lte' },
  { label: 'Is on or after', value: 'gte' },
  { label: 'Is between', value: 'isBetween' },
  { label: 'Is relative to today', value: 'isRelativeToToday' },
  { label: 'Is empty', value: 'isEmpty' },
  { label: 'Is not empty', value: 'isNotEmpty' },
] satisfies FilterOperatorOption[]

const SELECT_OPERATORS = [
  { label: 'Is', value: 'eq' },
  { label: 'Is not', value: 'ne' },
  { label: 'Is empty', value: 'isEmpty' },
  { label: 'Is not empty', value: 'isNotEmpty' },
] satisfies FilterOperatorOption[]

const MULTI_SELECT_OPERATORS = [
  { label: 'Has any of', value: 'inArray' },
  { label: 'Has none of', value: 'notInArray' },
  { label: 'Is empty', value: 'isEmpty' },
  { label: 'Is not empty', value: 'isNotEmpty' },
] satisfies FilterOperatorOption[]

const BOOLEAN_OPERATORS = [
  { label: 'Is', value: 'eq' },
  { label: 'Is not', value: 'ne' },
] satisfies FilterOperatorOption[]

const MULTI_VALUE_FILTER_VARIANTS: Set<FilterVariant> = new Set([
  'select',
  'multiSelect',
  'multiAsyncSelect',
  'range',
  'dateRange',
])

const FILTER_OPERATORS_BY_VARIANT: Record<
  FilterVariant,
  FilterOperatorOption[]
> = {
  asyncSelect: SELECT_OPERATORS,
  boolean: BOOLEAN_OPERATORS,
  date: DATE_OPERATORS,
  dateRange: DATE_OPERATORS,
  multiAsyncSelect: MULTI_SELECT_OPERATORS,
  multiSelect: MULTI_SELECT_OPERATORS,
  number: NUMERIC_OPERATORS,
  range: NUMERIC_OPERATORS,
  reset: [],
  select: SELECT_OPERATORS,
  text: TEXT_OPERATORS,
}

function getColumnVar(columnId: string, property: 'size' | 'offset') {
  const name = columnId.replace(
    /[^a-zA-Z0-9-]/g,
    (char) => `_${char.codePointAt(0)?.toString(16)}_`
  )
  return `--column-${name}-${property}`
}

export function getAriaSort(
  sorting: SortingState,
  columnId: string
): React.AriaAttributes['aria-sort'] {
  const sort = sorting[0]
  if (sort?.id !== columnId) {
    return undefined
  }
  return sort.desc ? 'descending' : 'ascending'
}

export function getVisibleSelectedRows<TData extends RowData>(
  table: Table<DataTableFeatures, TData>
) {
  return table.getRowModel().rows.filter((row) => row.getIsSelected())
}

export function getColumnPinningStyle<TData extends RowData>(
  column: Column<DataTableFeatures, TData>
): React.CSSProperties {
  const isPinned = column.getIsPinned()

  const startColumns = column.table.getStartVisibleLeafColumns?.() ?? []
  const endColumns = column.table.getEndVisibleLeafColumns?.() ?? []

  const isLastStart =
    isPinned === 'start' &&
    startColumns.length > 0 &&
    startColumns[startColumns.length - 1]?.id === column.id

  const isFirstEnd =
    isPinned === 'end' &&
    endColumns.length > 0 &&
    endColumns[0]?.id === column.id

  let boxShadow: string | undefined
  if (isLastStart) {
    boxShadow = '-4px 0 4px -4px var(--border) inset'
  } else if (isFirstEnd) {
    boxShadow = '4px 0 4px -4px var(--border) inset'
  }

  return {
    boxShadow,
    insetInlineEnd:
      isPinned === 'end'
        ? `var(${getColumnVar(column.id, 'offset')})`
        : undefined,
    insetInlineStart:
      isPinned === 'start'
        ? `var(${getColumnVar(column.id, 'offset')})`
        : undefined,
    opacity: isPinned ? 0.97 : 1,
    position: isPinned ? 'sticky' : 'relative',
    width: `var(${getColumnVar(column.id, 'size')})`,
    zIndex: isPinned ? 20 : undefined,
  }
}

export function getColumnSizingStyle<TData extends RowData>(
  table: Table<DataTableFeatures, TData>
): React.CSSProperties {
  const style: Record<string, string> = {
    minWidth: `${table.getTotalSize()}px`,
  }

  for (const header of table.getFlatHeaders()) {
    style[getColumnVar(header.column.id, 'size')] = `${header.getSize()}px`
  }

  for (const { column } of table.getLeafHeaders()) {
    const isPinned = column.getIsPinned()
    if (!isPinned) {
      continue
    }

    const offset =
      isPinned === 'start' ? column.getStart('start') : column.getAfter('end')
    style[getColumnVar(column.id, 'offset')] = `${offset}px`
  }

  return style
}

export function getFilterOperators(filterVariant: FilterVariant) {
  return FILTER_OPERATORS_BY_VARIANT[filterVariant] ?? []
}

export function getDefaultFilterOperator(filterVariant: FilterVariant) {
  const operators = getFilterOperators(filterVariant)

  return operators[0]?.value ?? (filterVariant === 'text' ? 'iLike' : 'eq')
}

export function getIsEditableTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) {
    return false
  }

  return (
    target.isContentEditable ||
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  )
}

export function getIsValuelessOperator(operator: FilterOperator) {
  return operator === 'isEmpty' || operator === 'isNotEmpty'
}

export function coerceFilterValue(
  operator: FilterOperator,
  value: string | string[]
) {
  if (getIsValuelessOperator(operator)) {
    return ''
  }

  if (operator === 'inArray' || operator === 'notInArray') {
    if (Array.isArray(value)) {
      return value
    }
    return value ? [value] : []
  }

  if (operator === 'isBetween') {
    return Array.isArray(value) ? value : [value, '']
  }

  if (Array.isArray(value)) {
    return value.find((item) => item !== '') ?? ''
  }

  return value
}

export function getDefaultFilter<TData extends RowData>(
  column: Column<DataTableFeatures, TData>
) {
  const variant = column.columnDef.meta?.variant ?? 'text'

  return {
    id: column.id,
    operator: getDefaultFilterOperator(variant),
    value: '',
    variant,
  }
}

export function getSelectFilterValue(filter: ColumnFilterItem) {
  if (filter.variant === 'multiSelect') {
    return Array.isArray(filter.value) ? filter.value : []
  }

  return typeof filter.value === 'string' ? filter.value : undefined
}

const CALENDAR_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

export function parseFilterDate(value: unknown): Date | undefined {
  if (value instanceof Date) {
    return getValidDate(value)
  }
  if (typeof value === 'number') {
    return getValidDate(new Date(value))
  }
  if (typeof value !== 'string' || value.trim() === '') {
    return undefined
  }

  const text = value.trim()
  const match = CALENDAR_DATE_PATTERN.exec(text)
  if (match) {
    const [, year, month, day] = match.map(Number)
    if (year === undefined || month === undefined || day === undefined) {
      return undefined
    }
    const date = new Date(year, month - 1, day)
    return date.getFullYear() === year &&
      date.getMonth() === month - 1 &&
      date.getDate() === day
      ? date
      : undefined
  }

  const numeric = Number(text)
  return getValidDate(new Date(Number.isNaN(numeric) ? text : numeric))
}

export function formatFilterDate(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function getValidDate(date: Date) {
  return Number.isNaN(date.getTime()) ? undefined : date
}

function stringifyFilterDate(value: unknown) {
  const date = parseFilterDate(value)
  return date ? formatFilterDate(date) : ''
}

export function getIsDateVariant(variant: FilterVariant) {
  return variant === 'date' || variant === 'dateRange'
}

function getFilterValueStringifier(
  variant: FilterVariant,
  operator: FilterOperator
) {
  return getIsDateVariant(variant) && operator !== 'isRelativeToToday'
    ? stringifyFilterDate
    : stringifyFilterValue
}

export function getFilterDates(value: ColumnFilterItem['value']) {
  return (Array.isArray(value) ? value : [value]).flatMap((item) => {
    const date = parseFilterDate(item)
    return date ? [date] : []
  })
}

export function getFilterDateValue(date: Date | undefined) {
  return date ? formatFilterDate(date) : ''
}

export function getDateFilterLabel(filter: ColumnFilterItem) {
  const [startDate, endDate] = getFilterDates(filter.value)
  if (!startDate) {
    return undefined
  }

  const start = formatDate(startDate, { month: 'short' })
  if (
    filter.operator !== 'isBetween' ||
    !endDate ||
    startDate.toDateString() === endDate.toDateString()
  ) {
    return start
  }

  return `${start} - ${formatDate(endDate, { month: 'short' })}`
}

export function stringifyFilterValue(value: unknown): string {
  if (value == null) {
    return ''
  }
  if (value instanceof Date) {
    return value.toISOString()
  }
  if (typeof value === 'object') {
    return JSON.stringify(value)
  }
  return String(value as string | number | boolean | bigint)
}

export function getIsMultiValueVariant(variant: FilterVariant) {
  return MULTI_VALUE_FILTER_VARIANTS.has(variant)
}

export function getPlainFilterOperator(variant: FilterVariant): FilterOperator {
  if (
    variant === 'select' ||
    variant === 'multiSelect' ||
    variant === 'asyncSelect' ||
    variant === 'multiAsyncSelect'
  ) {
    return 'inArray'
  }
  if (variant === 'range' || variant === 'dateRange') {
    return 'isBetween'
  }
  return getDefaultFilterOperator(variant)
}

export function getIsPlainFilter(filter: ColumnFilterItem) {
  return (
    filter.operator === getPlainFilterOperator(filter.variant) &&
    Array.isArray(filter.value) === getIsMultiValueVariant(filter.variant)
  )
}

export function getPlainFilterId(columnId: string) {
  return `${columnId}-filter`
}

export function createPlainFilter<TColumnId extends string>(
  id: TColumnId,
  variant: FilterVariant,
  value: unknown
): ColumnFilterItem<TColumnId> | null {
  if (value === undefined || value === null || value === '') {
    return null
  }

  const operator = getPlainFilterOperator(variant)
  const filterId = getPlainFilterId(id)
  const stringify = getFilterValueStringifier(variant, operator)

  if (getIsMultiValueVariant(variant)) {
    const values = (Array.isArray(value) ? value : [value]).map(stringify)
    if (values.every((item) => item === '')) {
      return null
    }
    return { filterId, id, operator, value: values, variant }
  }

  if (Array.isArray(value)) {
    return null
  }

  return { filterId, id, operator, value: stringify(value), variant }
}

export function normalizeColumnFilter(
  filter: ColumnFilter,
  variant: FilterVariant
): ColumnFilterItem {
  const filterId = filter.filterId ?? getPlainFilterId(filter.id)

  if (filter.operator) {
    const filterVariant = filter.variant ?? variant
    const stringify = getFilterValueStringifier(filterVariant, filter.operator)

    return {
      filterId,
      id: filter.id,
      operator: filter.operator,
      value: Array.isArray(filter.value)
        ? filter.value.map(stringify)
        : stringify(filter.value),
      variant: filterVariant,
    }
  }

  const item = createPlainFilter(filter.id, variant, filter.value)
  if (item) {
    return { ...item, filterId }
  }

  return {
    filterId,
    id: filter.id,
    operator: getPlainFilterOperator(variant),
    value: getIsMultiValueVariant(variant) ? [] : '',
    variant,
  }
}

export function getPlainFilterValue(filter: ColumnFilterItem): unknown {
  const { variant, value } = filter

  if (variant === 'select' || variant === 'multiSelect') {
    return Array.isArray(value) ? value : [value]
  }

  if (variant === 'range') {
    return Array.isArray(value)
      ? value.map((item) => (item === '' ? undefined : Number(item)))
      : value
  }

  if (getIsDateVariant(variant)) {
    return Array.isArray(value)
      ? value.map((item) => parseFilterDate(item)?.getTime())
      : parseFilterDate(value)?.getTime()
  }

  return value
}

export function getIsActiveFilter(filter: ColumnFilterItem) {
  return (
    getIsValuelessOperator(filter.operator) ||
    (Array.isArray(filter.value)
      ? filter.value.some((value) => value !== '')
      : filter.value !== '' &&
        filter.value !== null &&
        filter.value !== undefined)
  )
}

export function getActiveFilters<TFilterItem extends ColumnFilterItem>(
  filters: TFilterItem[]
): TFilterItem[] {
  return filters.filter(getIsActiveFilter)
}
