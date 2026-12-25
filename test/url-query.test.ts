import { describe, expect, it } from 'vitest'
import { firstQuery, resolveCollectionViewMode, shouldResetIconSelection } from '../src/utils/query'

describe('url query helpers', () => {
  it('returns first string entry when query param is repeated', () => {
    expect(firstQuery('home')).toBe('home')
    expect(firstQuery(['home', 'arrow'])).toBe('home')
    expect(firstQuery([null, 'arrow'])).toBe('')
    expect(firstQuery(undefined)).toBe('')
  })

  it('honors explicit ?view=grid and ?view=list over stored listType', () => {
    expect(resolveCollectionViewMode({
      graphEnabled: true,
      rawViewQuery: 'list',
      preferGraphView: false,
      listType: 'grid',
    })).toBe('list')

    expect(resolveCollectionViewMode({
      graphEnabled: true,
      rawViewQuery: 'grid',
      preferGraphView: false,
      listType: 'list',
    })).toBe('grid')

    expect(resolveCollectionViewMode({
      graphEnabled: true,
      rawViewQuery: '',
      preferGraphView: true,
      listType: 'grid',
    })).toBe('graph')

    expect(resolveCollectionViewMode({
      graphEnabled: false,
      rawViewQuery: 'graph',
      preferGraphView: true,
      listType: 'list',
    })).toBe('list')
  })

  it('preserves ?icon= across navigations that change search/sketch along with icon', () => {
    // Navigating from /collection/all?s=home (no icon) -> /collection/mdi?icon=mdi:home
    expect(shouldResetIconSelection({
      prevSearch: 'home',
      nextSearch: '',
      prevSketch: '',
      nextSketch: '',
      prevIcon: '',
      nextIcon: 'mdi:home',
    })).toBe(false)

    // Navigating from /collection/mdi?s=home&icon=mdi:star -> /collection/mdi?icon=mdi:home
    expect(shouldResetIconSelection({
      prevSearch: 'home',
      nextSearch: '',
      prevSketch: '',
      nextSketch: '',
      prevIcon: 'mdi:star',
      nextIcon: 'mdi:home',
    })).toBe(false)

    // Typing in search box while icon detail is open keeps same icon across ticks -> should reset
    expect(shouldResetIconSelection({
      prevSearch: '',
      nextSearch: 'arrow',
      prevSketch: '',
      nextSketch: '',
      prevIcon: 'mdi:home',
      nextIcon: 'mdi:home',
    })).toBe(true)

    // Async sketch result refresh without search/sketch input change -> should not reset
    expect(shouldResetIconSelection({
      prevSearch: '',
      nextSearch: '',
      prevSketch: 'abc',
      nextSketch: 'abc',
      prevIcon: 'mdi:home',
      nextIcon: 'mdi:home',
    })).toBe(false)
  })
})
