import type {
  ReactTable,
  RowData,
  Cell as VendorCell,
  Column as VendorColumn,
  ColumnDef as VendorColumnDef,
  Header as VendorHeader,
  Row as VendorRow,
  TableState as VendorTableState,
} from '@tanstack/react-table'
import type { DataTableFeatures } from '@/lib/data-table-features'

export type {
  ColumnFilter,
  ColumnFiltersState,
  ColumnOrderState,
  ColumnSort,
  ColumnVisibilityState,
  OnChangeFn,
  PaginationState,
  RowData,
  RowSelectionState,
  SortDirection,
  SortingState,
  Updater,
} from '@tanstack/react-table'
export type ColumnDef<
  TData extends RowData,
  TValue = unknown,
> = VendorColumnDef<DataTableFeatures, TData, TValue>
export type Column<TData extends RowData, TValue = unknown> = VendorColumn<
  DataTableFeatures,
  TData,
  TValue
>
export type Table<TData extends RowData> = ReactTable<
  DataTableFeatures,
  TData,
  unknown
>
export type Row<TData extends RowData> = VendorRow<DataTableFeatures, TData>
export type TableState = VendorTableState<DataTableFeatures>

export type Cell<TData extends RowData, TValue = unknown> = VendorCell<
  DataTableFeatures,
  TData,
  TValue
>
export type Header<TData extends RowData, TValue = unknown> = VendorHeader<
  DataTableFeatures,
  TData,
  TValue
>
