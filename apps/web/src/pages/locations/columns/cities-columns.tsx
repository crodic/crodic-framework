import i18n from '@/i18n'
import type { ColumnDef } from '@/types/table'
import {
  Building2Icon,
  Edit2Icon,
  GlobeIcon,
  MapPinIcon,
  TextIcon,
  Trash2Icon,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { getDataTableActionsColumn } from '@/components/data-table/data-table-actions-column'
import { DataTableColumnHeader } from '@/components/data-table/data-table-column-header'
import { getDataTableSelectColumn } from '@/components/data-table/data-table-select-column'
import {
  TableRowAction,
  TableRowActions,
} from '@/components/data-table/table-row-actions'
import { CountryFlag } from '../components/country-flag'
import { fetchCountryFilterOptions, fetchStateFilterOptions } from '../queries'
import { CityColumnKey, type CitySchema } from '../schema'

interface GetCitiesColumnsProps {
  onEdit: (city: CitySchema) => void
  onDelete: (city: CitySchema) => void
}

export function getCitiesTableColumns({
  onEdit,
  onDelete,
}: GetCitiesColumnsProps): ColumnDef<CitySchema>[] {
  return [
    getDataTableSelectColumn<CitySchema>({ size: 32 }),
    {
      id: CityColumnKey.name,
      accessorFn: (row) => row.name,
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          label={i18n.t('locations.fields.name', 'City / District')}
        />
      ),
      cell: ({ row }) => (
        <span className='font-medium'>{row.original.name}</span>
      ),
      meta: {
        variant: 'text',
        placeholder: i18n.t('locations.fields.name', 'City / District'),
        label: i18n.t('locations.fields.name', 'City / District'),
        icon: MapPinIcon,
      },
      enableColumnFilter: true,
      enableSorting: true,
    },
    {
      id: CityColumnKey.stateCode,
      accessorFn: (row) => row.state?.name || row.stateCode,
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          label={i18n.t('locations.fields.state', 'State / Province')}
        />
      ),
      cell: ({ row }) =>
        row.original.state?.name || row.original.stateCode || '—',
      meta: {
        variant: 'multiAsyncSelect',
        label: i18n.t('locations.fields.state', 'State / Province'),
        icon: Building2Icon,
        fetchOptions: fetchStateFilterOptions,
        searchKey: 'search',
      },
      enableColumnFilter: true,
      enableSorting: true,
    },
    {
      id: CityColumnKey.countryCode,
      accessorFn: (row) => row.country?.name || row.countryCode,
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          label={i18n.t('locations.fields.country', 'Country')}
        />
      ),
      cell: ({ row }) => (
        <div className='flex items-center gap-2'>
          <CountryFlag
            iso2={row.original.country?.iso2 || row.original.countryCode}
            className='size-4 rounded-xs'
          />
          <span>
            {row.original.country?.name || row.original.countryCode || '—'}
          </span>
        </div>
      ),
      meta: {
        variant: 'multiAsyncSelect',
        label: i18n.t('locations.fields.country', 'Country'),
        icon: GlobeIcon,
        fetchOptions: fetchCountryFilterOptions,
        searchKey: 'search',
      },
      enableColumnFilter: true,
      enableSorting: true,
    },
    {
      id: CityColumnKey.code,
      accessorFn: (row) => row.stateCode,
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          label={i18n.t('locations.fields.code', 'Code')}
        />
      ),
      cell: ({ row }) =>
        row.original.stateCode ? (
          <Badge variant='outline' className='font-mono text-xs font-semibold'>
            {row.original.stateCode}
          </Badge>
        ) : (
          '—'
        ),
      meta: {
        variant: 'text',
        placeholder: 'Code...',
        label: i18n.t('locations.fields.code', 'Code'),
        icon: TextIcon,
      },
      enableColumnFilter: false,
      enableSorting: true,
    },
    {
      id: 'coordinates',
      accessorFn: (row) =>
        row.latitude && row.longitude
          ? `${row.latitude.toFixed(4)}, ${row.longitude.toFixed(4)}`
          : '—',
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          label={i18n.t('locations.fields.coordinates', 'Coordinates')}
        />
      ),
      cell: ({ row }) =>
        row.original.latitude && row.original.longitude ? (
          <span className='text-muted-foreground font-mono text-xs'>
            {row.original.latitude.toFixed(4)},{' '}
            {row.original.longitude.toFixed(4)}
          </span>
        ) : (
          '—'
        ),
      enableSorting: false,
    },
    getDataTableActionsColumn<CitySchema>({
      wrapContent: false,
      meta: { variant: 'reset' },
      actions: ({ row }) => (
        <TableRowActions>
          <TableRowAction
            label={<>{i18n.t('buttons.edit', 'Edit')}</>}
            icon={<Edit2Icon className='mr-2 size-4' />}
            onSelect={() => onEdit(row.original)}
          />
          <TableRowAction
            label={<>{i18n.t('buttons.delete', 'Delete')}</>}
            icon={<Trash2Icon className='mr-2 size-4' />}
            onSelect={() => onDelete(row.original)}
            destructive
          />
        </TableRowActions>
      ),
      size: 50,
      enableHiding: false,
    }),
  ]
}
