// @vitest-environment jsdom
import { addCollection, buildIcon } from 'iconify-icon'
import { describe, expect, it, vi } from 'vitest'
import { customIconSet, customSketchSet, parseCustomSet, visibleCustomIcons } from '../src/data/custom'
import { compileIcon } from '../src/utils/icon-render'
import { getIconSnippet } from '../src/utils/icons'
import { getSvgSymbol } from '../src/utils/pack'

vi.mock('../src/store', () => ({
  getTransformedId: (id: string) => id,
}))

function parse(body: string, extra = {}) {
  return parseCustomSet(JSON.stringify({
    prefix: 'studio',
    icons: {
      box: { body },
    },
    ...extra,
  }), new Set())
}

describe('custom SVG import', () => {
  it('rebuilds static markup and keeps color names containing url', () => {
    const { data } = parse('<g><path fill=\'burlywood\' d=\'M0 0h8v8Z\'></path></g>')
    expect(data.icons.box.body).toBe('<g><path fill="burlywood" d="M0 0h8v8Z"/></g>')
  })

  it.each([
    '<script/>',
    '<path onclick="run()"/>',
    '<path fill="url(elsewhere)"/>',
    '<path fill="url(https://example.com/image.svg)"/>',
    '<path fill="url(#a) url(other)"/>',
    '<g><path></g>',
  ])('rejects unsafe or invalid SVG %s', (body) => {
    expect(() => parse(body)).toThrow()
  })

  it('resolves visibility, offsets and transforms before counting or previewing icons', () => {
    const source = {
      left: -8,
      top: -8,
      width: 16,
      height: 16,
      icons: {
        base: { hidden: true, body: '<path/>' },
      },
      aliases: {
        mirror: { parent: 'base', hidden: false, hFlip: true },
        inherited: { parent: 'base' },
        shifted: { parent: 'mirror', left: 2 },
      },
      categories: {
        Shapes: ['base', 'mirror', 'inherited'],
      },
    }
    const { data } = parse('', source)
    const icons = visibleCustomIcons(data)
    expect(Object.keys(icons)).toEqual(['mirror', 'shifted'])
    expect(data.categories).toEqual({
      Shapes: ['mirror'],
    })
    const sketch = customSketchSet(data)
    expect(Object.keys(sketch.icons)).toEqual(['mirror', 'shifted'])
    expect(sketch.icons.mirror).toEqual({
      body: buildIcon(icons.mirror).body,
      left: 0,
      top: 0,
      width: 16,
      height: 16,
    })
    expect(icons.mirror.hFlip).toBe(true)
    expect(buildIcon(icons.mirror).body).toContain('translate(8 8) scale(-1 1)')
    const plain = parse('<path/>', { left: -8, top: -8 })
    expect(buildIcon(visibleCustomIcons(plain.data).box).attributes.viewBox).toBe('-8 -8 16 16')
    expect(icons.shifted.left).toBe(2)
    expect(() => parse('', {
      ...source,
      aliases: { inherited: source.aliases.inherited },
    })).toThrow()
  })

  it('isolates IDs in grid icons and sprite symbols, including aliases', async () => {
    const shape = (color: string) => ({
      body: `<defs><linearGradient id="a"><stop stop-color="${color}"/></linearGradient><clipPath id="c"><circle r="2"/></clipPath><mask id="m"><rect width="8" height="8"/></mask></defs><path fill="url(#a)" stroke="url(#a)" clip-path="url(#c)" mask="url(#m)" d="M0 0h8v8Z"/>`,
    })
    const { data } = parse('', {
      icons: {
        red: shape('red'),
        blue: shape('blue'),
      },
      aliases: {
        flipped: { parent: 'red', hFlip: true },
      },
    })
    const resolved = customIconSet(data)
    addCollection(resolved)
    const ids = new Set<string>()
    for (const [name, icon] of Object.entries(resolved.icons)) {
      const id = `studio:${name}`
      const grid = compileIcon(id, icon).svgHtml
      const symbol = await getSvgSymbol([], id)
      for (const suffix of ['a', 'c', 'm']) {
        const scoped = `ic_studio_${name}_${suffix}`
        expect(ids.has(scoped)).toBe(false)
        ids.add(scoped)
        for (const svg of [grid, symbol]) {
          expect(svg).toContain(`id="${scoped}"`)
          expect(svg).toContain(`url(#${scoped})`)
          expect(svg).not.toContain('url(#a)')
        }
      }
    }
  })

  it('keeps CSS data URLs quoted and hides loader-only formats for imports', async () => {
    const { data } = parse('<path d="M0 0h8v8Z"/>')
    addCollection(customIconSet(data))
    const sets = [
      { id: 'studio', name: 'Studio', custom: true },
    ]
    const css = await getIconSnippet(sets, 'studio:box', 'css')
    expect(css).toContain('url("data:image/svg+xml')
    for (const type of ['unocss', 'unocss-attributify', 'unplugin']) {
      expect(await getIconSnippet(sets, 'studio:box', type)).toBeUndefined()
      expect(await getIconSnippet([], 'mdi:home', type)).toBeTruthy()
    }
  })

  it('rejects unsafe names and escapes previously saved names in snippets', async () => {
    const name = '*/marker/*'
    expect(() => parse('<path/>', {
      info: { name },
    })).toThrow()
    addCollection(customIconSet(parse('<path/>').data))
    const sets = [
      { id: 'studio', name, custom: true },
    ]
    for (const format of ['jsx', 'tsx', 'react-native']) {
      const snippet = await getIconSnippet(sets, 'studio:box', format)
      expect(snippet).toContain('Icon from * /marker/*')
      expect(snippet).not.toContain(name)
    }
  })
})
