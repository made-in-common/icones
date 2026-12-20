import type { CollectionListType } from '../sekiso/behavior/collection'

export interface CollectionViewModeInput {
  rawViewQuery: string
  graphEnabled: boolean
  preferGraphView: boolean
  listType: string
}

export function resolveCollectionViewMode({
  rawViewQuery,
  graphEnabled,
  preferGraphView,
  listType,
}: CollectionViewModeInput): CollectionListType {
  if (rawViewQuery === 'graph' && graphEnabled)
    return 'graph'
  if (rawViewQuery === 'grid' || rawViewQuery === 'list')
    return rawViewQuery
  if (graphEnabled && preferGraphView)
    return 'graph'
  return listType === 'list'
    ? 'list'
    : 'grid'
}

export interface IconSelectionInput {
  current: string
  previousCurrent: string
  search: string
  previousSearch: string
  sketchQuery: string
  previousSketchQuery: string
}

/**
 * Clear the selected icon when the user changes the search or sketch.
 * Route navigations can change those params together with `icon`; keep the
 * icon selected by the destination URL in that case.
 */
export function shouldClearIconSelection({
  current,
  previousCurrent,
  search,
  previousSearch,
  sketchQuery,
  previousSketchQuery,
}: IconSelectionInput): boolean {
  if (!current)
    return false
  const queryChanged = search !== previousSearch || sketchQuery !== previousSketchQuery
  return queryChanged && current === previousCurrent
}
