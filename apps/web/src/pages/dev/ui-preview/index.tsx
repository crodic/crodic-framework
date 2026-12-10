import { useMemo, useState } from 'react'
import type { ColumnDef } from '@/types/table'
import { useDataTable } from '@/hooks/use-data-table'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { DataTable } from '@/components/data-table/data-table'
import { DataTableExpandingCell } from '@/components/data-table/data-table-expand-column'
import { DataTableViewOptions } from '@/components/data-table/data-table-view-options'
import { Main } from '@/components/layout/main'
import { PageHeader } from '@/components/layout/page-shell'

function getWorkflowStatusVariant(status: WorkflowDemoRow['status']) {
  switch (status) {
    case 'healthy':
      return 'default'
    case 'warning':
      return 'secondary'
    case 'blocked':
      return 'destructive'
  }
}

type WorkflowDemoRow = {
  id: string
  name: string
  kind: 'company' | 'team' | 'workflow'
  owner: string
  status: 'healthy' | 'warning' | 'blocked'
  lastRun: string
  gross?: string
  priority: 'low' | 'medium' | 'high'
  region: string
  environment: string
  sla: string
  latency: string
  errors: number
  throughput: string
  storage: string
  cost: string
  release: string
  assignee: string
  subRows?: WorkflowDemoRow[]
}

const workflowDemoRows = createWorkflowDemoRows()

function createWorkflowDemoRows(): WorkflowDemoRow[] {
  const companies = [
    'Platform',
    'Operations',
    'Commerce',
    'Identity',
    'Analytics',
    'Messaging',
    'Media',
    'Trust',
  ]
  const teams = ['Core', 'Automation', 'Integrations', 'Insights', 'Delivery']
  const workflows = [
    'File processing',
    'Storage sync',
    'Health rollup',
    'Notifications',
    'Billing sync',
    'Permission audit',
    'Report export',
    'Webhook replay',
    'Search indexing',
    'Session cleanup',
  ]

  return companies.map((company, companyIndex) => {
    const companyChildren = teams.map((team, teamIndex) => {
      const teamChildren = workflows.map((workflow, workflowIndex) =>
        makeWorkflowDemoRow({
          id: `${company}-${team}-${workflow}`
            .toLowerCase()
            .replace(/\s/g, '-'),
          name: workflow,
          kind: 'workflow',
          owner: team,
          seed: companyIndex * 100 + teamIndex * 10 + workflowIndex,
        })
      )

      return makeWorkflowDemoRow({
        id: `${company}-${team}`.toLowerCase().replace(/\s/g, '-'),
        name: `${team} (${teamChildren.length})`,
        kind: 'team',
        owner: company,
        seed: companyIndex * 10 + teamIndex,
        subRows: teamChildren,
      })
    })

    return makeWorkflowDemoRow({
      id: company.toLowerCase(),
      name: `${company} (${companyChildren.length * workflows.length})`,
      kind: 'company',
      owner: company,
      seed: companyIndex,
      subRows: companyChildren,
    })
  })
}

function makeWorkflowDemoRow({
  id,
  name,
  kind,
  owner,
  seed,
  subRows,
}: {
  id: string
  name: string
  kind: WorkflowDemoRow['kind']
  owner: string
  seed: number
  subRows?: WorkflowDemoRow[]
}): WorkflowDemoRow {
  const statuses: WorkflowDemoRow['status'][] = [
    'healthy',
    'warning',
    'blocked',
  ]
  const priorities: WorkflowDemoRow['priority'][] = ['low', 'medium', 'high']
  const regions = ['us-east', 'us-west', 'eu-central', 'ap-southeast']
  const environments = ['production', 'staging', 'preview']
  const status = kind === 'company' ? statuses[seed % 2] : statuses[seed % 3]

  return {
    id,
    name,
    kind,
    owner,
    status,
    priority: priorities[seed % priorities.length],
    region: regions[seed % regions.length],
    environment: environments[seed % environments.length],
    lastRun: `${(seed % 59) + 1} minutes ago`,
    gross:
      status === 'blocked'
        ? 'Paused'
        : `${(99.95 - (seed % 18) / 10).toFixed(2)}%`,
    sla: `${(99.9 - (seed % 8) / 100).toFixed(2)}%`,
    latency: `${80 + (seed % 37) * 7} ms`,
    errors: seed % 11,
    throughput: `${1_200 + seed * 17}/min`,
    storage: `${12 + (seed % 90)} GB`,
    cost: `$${(120 + seed * 3.75).toFixed(2)}`,
    release: `2026.${(seed % 12) + 1}.${(seed % 28) + 1}`,
    assignee: ['Ada', 'Grace', 'Linus', 'Margaret', 'Ken'][seed % 5],
    subRows,
  }
}

export function PageUiPreview() {
  return (
    <>
      <Main className='flex flex-1 flex-col'>
        <PageHeader
          title={<>UI Preview</>}
          description={
            <>
              Preview complex UI components like the DataTable feature
              playground.
            </>
          }
        />
        <ExpandingDataTableDemo />
      </Main>
    </>
  )
}

export function ExpandingDataTableDemo() {
  const [enableExpanding, setEnableExpanding] = useState(true)
  const tableData = workflowDemoRows
  const visibleLeafRows = useMemo(
    () => countWorkflowLeafRows(tableData),
    [tableData]
  )
  const columns = useMemo<ColumnDef<WorkflowDemoRow>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Group',
        cell: ({ row }) => (
          <DataTableExpandingCell row={row}>
            <div className='min-w-0'>
              <p className='truncate font-medium'>{row.original.name}</p>
              <p className='text-muted-foreground truncate text-xs'>
                {row.original.kind}
              </p>
            </div>
          </DataTableExpandingCell>
        ),
        minSize: 280,
      },
      {
        accessorKey: 'gross',
        header: 'Gross',
        cell: ({ row }) => row.original.gross ?? '-',
      },
      { accessorKey: 'owner', header: 'Company' },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => (
          <Badge variant={getWorkflowStatusVariant(row.original.status)}>
            {row.original.status}
          </Badge>
        ),
      },
      { accessorKey: 'lastRun', header: 'Last run' },
      {
        accessorKey: 'priority',
        header: 'Priority',
        cell: ({ row }) => (
          <Badge variant='outline'>{row.original.priority}</Badge>
        ),
      },
      { accessorKey: 'region', header: 'Region' },
      { accessorKey: 'environment', header: 'Environment' },
      { accessorKey: 'sla', header: 'SLA' },
      { accessorKey: 'latency', header: 'Latency' },
      { accessorKey: 'errors', header: 'Errors' },
      { accessorKey: 'throughput', header: 'Throughput' },
      { accessorKey: 'storage', header: 'Storage' },
      { accessorKey: 'cost', header: 'Cost' },
      { accessorKey: 'release', header: 'Release' },
      { accessorKey: 'assignee', header: 'Assignee' },
    ],
    []
  )

  const { table } = useDataTable({
    clearOnDefault: true,
    data: tableData,
    columns,
    pageCount: 1,
    initialState: {
      pagination: { pageIndex: 0, pageSize: 10 },
      columnVisibility: {
        environment: false,
        sla: false,
        latency: false,
        errors: false,
        throughput: false,
        storage: false,
        cost: false,
        release: false,
        assignee: false,
      },
    },
    queryKeys: {
      page: 'dashboardSubRowsPage',
      perPage: 'dashboardSubRowsPerPage',
      sort: 'dashboardSubRowsSort',
    },
    getRowId: (row) => row.id,
    getSubRows: (row) => row.subRows,
    enableExpanding,
  })

  return (
    <Card className='min-w-0 overflow-hidden'>
      <CardHeader className='gap-4'>
        <div>
          <CardTitle>DataTable feature playground</CardTitle>
          <CardDescription>
            Toggle expanding on a larger tree dataset.
          </CardDescription>
        </div>
        <label className='flex w-full items-center justify-between gap-3 rounded-md border px-3 py-2 text-sm sm:w-[180px]'>
          <span>Expanding</span>
          <input
            type='checkbox'
            checked={enableExpanding}
            onChange={(event) => setEnableExpanding(event.target.checked)}
          />
        </label>
        <div className='text-muted-foreground flex flex-wrap gap-2 text-xs'>
          <Badge variant='secondary'>{tableData.length} groups loaded</Badge>
          <Badge variant='secondary'>{visibleLeafRows} workflows</Badge>
          <Badge variant='secondary'>
            {table.getVisibleLeafColumns().length} / {columns.length} columns
          </Badge>
        </div>
      </CardHeader>
      <CardContent className='min-w-0 overflow-hidden'>
        <div className='mb-2 flex min-w-0 items-center justify-between gap-3'>
          <p className='text-muted-foreground text-xs'>
            Extra metric columns are hidden by default to keep the dashboard
            layout stable.
          </p>
          <DataTableViewOptions table={table} />
        </div>
        <div className='max-w-full min-w-0 overflow-hidden'>
          <DataTable className='min-w-0' table={table} />
        </div>
      </CardContent>
    </Card>
  )
}

function countWorkflowLeafRows(rows: WorkflowDemoRow[]): number {
  return rows.reduce((total, row) => {
    if (!row.subRows?.length) return total + 1
    return total + countWorkflowLeafRows(row.subRows)
  }, 0)
}
