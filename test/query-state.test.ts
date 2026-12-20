import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { resolveCollectionViewMode, shouldClearIconSelection } from '../src/utils/collection-view'
import { firstQueryString } from '../src/utils/query'

const route = {
  query: {
    s: ['home', 'arrow'] as unknown,
  },
}
const router = {
  replace: vi.fn(),
  push: vi.fn(),
}

vi.mock('vue-router', () => ({
  useRoute: () => route,
  useRouter: () => router,
}))

function stubBrowserGlobals() {
  const storage = new Map<string, string>()
  const localStorage = {
    get length() { return storage.size },
    clear: () => storage.clear(),
    getItem: (key: string) => storage.get(key) ?? null,
    key: (index: number) => Array.from(storage.keys())[index] ?? null,
    removeItem: (key: string) => storage.delete(key),
    setItem: (key: string, value: string) => storage.set(key, String(value)),
  }
  vi.stubGlobal('Storage', class {})
  vi.stubGlobal('localStorage', localStorage)
  vi.stubGlobal('location', {
    protocol: 'https:',
    origin: 'https://icones.js.org',
    href: 'https://icones.js.org/',
  })
  vi.stubGlobal('window', {
    localStorage,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    matchMedia: vi.fn(() => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  })
  vi.stubGlobal('document', {
    createElement: vi.fn(() => ({})),
    documentElement: {
      classList: {
        toggle: vi.fn(),
      },
      setAttribute: vi.fn(),
    },
  })
}

describe('duplicate search query params', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('uses the first search value when the URL repeats ?s=', async () => {
    vi.useFakeTimers()
    vi.resetModules()
    stubBrowserGlobals()
    route.query = {
      s: ['home', 'arrow'],
    }
    const { useSearch } = await import('../src/hooks/search')
    const { search } = useSearch(ref(null))
    expect(search.value).toBe('home')
    expect(search.value.trim()).toBe('home')
  })
})

describe('open_icon WebMCP tool', () => {
  beforeEach(() => {
    vi.resetModules()
    stubBrowserGlobals()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('passes explicit grid and list views in the query', async () => {
    const { createAgentTools } = await import('../src/utils/agent-tools')
    const push = vi.fn(async () => true)
    const tools = createAgentTools({ push } as any)
    const openIcon = tools.find(tool => tool.name === 'open_icon')!

    await openIcon.execute({ id: 'mdi:home', view: 'list' })
    expect(push).toHaveBeenLastCalledWith({
      path: '/collection/mdi',
      query: { icon: 'mdi:home', view: 'list' },
    })

    await openIcon.execute({ id: 'mdi:home', view: 'grid' })
    expect(push).toHaveBeenLastCalledWith({
      path: '/collection/mdi',
      query: { icon: 'mdi:home', view: 'grid' },
    })
  })
})

describe('firstQueryString', () => {
  it('returns the first string value of single, repeated, or null-padded params', () => {
    expect(firstQueryString('home')).toBe('home')
    expect(firstQueryString(['home', 'arrow'])).toBe('home')
    expect(firstQueryString([null, 'home'])).toBe('home')
    expect(firstQueryString(undefined)).toBe('')
    expect(firstQueryString(null)).toBe('')
  })
})

describe('resolveCollectionViewMode', () => {
  const base = {
    rawViewQuery: '',
    graphEnabled: true,
    preferGraphView: false,
    listType: 'grid',
  }

  it('respects explicit grid and list URL params over the saved list type', () => {
    expect(resolveCollectionViewMode({ ...base, rawViewQuery: 'list', listType: 'grid' })).toBe('list')
    expect(resolveCollectionViewMode({ ...base, rawViewQuery: 'grid', listType: 'list' })).toBe('grid')
    expect(resolveCollectionViewMode({ ...base, rawViewQuery: 'list', preferGraphView: true })).toBe('list')
  })

  it('uses graph only when supported, falling back to the saved list type', () => {
    expect(resolveCollectionViewMode({ ...base, rawViewQuery: 'graph' })).toBe('graph')
    expect(resolveCollectionViewMode({
      ...base,
      rawViewQuery: 'graph',
      graphEnabled: false,
      listType: 'list',
    })).toBe('list')
    expect(resolveCollectionViewMode({ ...base, preferGraphView: true })).toBe('graph')
    expect(resolveCollectionViewMode({ ...base, preferGraphView: true, graphEnabled: false })).toBe('grid')
  })
})

describe('shouldClearIconSelection', () => {
  const base = {
    current: 'mdi:home',
    previousCurrent: 'mdi:home',
    search: '',
    previousSearch: '',
    sketchQuery: '',
    previousSketchQuery: '',
  }

  it('clears the selected icon when the user changes the search or sketch', () => {
    expect(shouldClearIconSelection({ ...base, search: 'arrow' })).toBe(true)
    expect(shouldClearIconSelection({ ...base, sketchQuery: 'sketch', previousSketchQuery: '' })).toBe(true)
  })

  it('keeps the destination icon when a navigation changes search or sketch together with icon', () => {
    expect(shouldClearIconSelection({
      ...base,
      current: 'mdi:home',
      previousCurrent: '',
      search: '',
      previousSearch: 'home',
    })).toBe(false)
    expect(shouldClearIconSelection({
      ...base,
      current: 'mdi:home',
      previousCurrent: '',
      search: '',
      previousSearch: '',
      sketchQuery: '',
      previousSketchQuery: 'drawing',
    })).toBe(false)
  })

  it('does nothing without a selected icon or query change', () => {
    expect(shouldClearIconSelection({ ...base, current: '' })).toBe(false)
    expect(shouldClearIconSelection(base)).toBe(false)
  })
})
