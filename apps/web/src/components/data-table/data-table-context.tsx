'use client'

import * as React from 'react'

export type DataTableFilterMode = 'header' | 'toolbar' | 'menu' | 'none'

export const DataTableFilterModeContext =
  React.createContext<DataTableFilterMode>('toolbar')

export function useDataTableFilterMode() {
  return React.useContext(DataTableFilterModeContext)
}
