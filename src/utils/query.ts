export function cleanupQuery(query: Record<string, string | undefined | null | (string | null)[]>) {
  for (const key of Object.keys(query)) {
    const value = query[key]
    if (!value || (Array.isArray(value) && value.length === 0))
      delete query[key]
  }
  return query
}

export function parseQueryList(value: string | null | undefined | (string | null)[]): string[] {
  if (!value)
    return []
  const raw = Array.isArray(value)
    ? value
    : [value]
  const seen = new Set<string>()
  const result: string[] = []
  for (const entry of raw) {
    if (!entry)
      continue
    for (const part of entry.split(',')) {
      const item = part.trim()
      if (item && !seen.has(item)) {
        seen.add(item)
        result.push(item)
      }
    }
  }
  return result
}

export function firstQuery(value: unknown): string {
  if (Array.isArray(value)) {
    return typeof value[0] === 'string'
      ? value[0]
      : ''
  }
  return typeof value === 'string'
    ? value
    : ''
}

export function resolveCollectionViewMode(options: {
  graphEnabled: boolean
  rawViewQuery: string
  preferGraphView: boolean
  listType: string
}): 'grid' | 'list' | 'graph' {
  const { graphEnabled, rawViewQuery, preferGraphView, listType } = options
  if (graphEnabled && (rawViewQuery === 'graph' || (!rawViewQuery && preferGraphView)))
    return 'graph'
  if (rawViewQuery === 'list' || rawViewQuery === 'grid')
    return rawViewQuery
  return listType === 'list'
    ? 'list'
    : 'grid'
}

export function shouldResetIconSelection(options: {
  nextSearch: string
  prevSearch: string
  nextSketch: string
  prevSketch: string
  nextIcon: string
  prevIcon: string
}): boolean {
  const { nextSearch, prevSearch, nextSketch, prevSketch, nextIcon, prevIcon } = options
  const inputsChanged = nextSearch !== prevSearch || nextSketch !== prevSketch
  // Preserve explicit `?icon=` when a route navigation changes `?s=`/`?draw=` and `?icon=` together.
  return inputsChanged && Boolean(nextIcon) && nextIcon === prevIcon
}

export function serializeQueryList(values: readonly string[]): string {
  const seen = new Set<string>()
  const result: string[] = []
  for (const value of values) {
    const item = value.trim()
    if (item && !seen.has(item)) {
      seen.add(item)
      result.push(item)
    }
  }
  return result.join(',')
}
