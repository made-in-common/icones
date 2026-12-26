import { describe, expect, it } from 'vitest'
import { cleanBody, validateCustomSet } from '../src/data/custom'

const reserved = new Set(['mdi', 'all', 'favorited', 'recent'])
const icons = {
  box: { body: '<path d="M0 0h8v8Z"/>' },
}
function validate(overrides: Record<string, unknown> = {}) {
  return validateCustomSet(JSON.stringify({ prefix: 'my-set', icons, ...overrides }), reserved)
}

describe('local Iconify collections', () => {
  it('keeps icon geometry, categories and aliases while excluding arbitrary metadata', () => {
    const aliases = {
      mirror: { parent: 'box', hFlip: true },
    }
    const categories = {
      Shapes: ['box'],
    }
    const result = validate({
      info: { name: 'My set', url: 'https://example.com' },
      categories,
      aliases,
      width: 24,
    })
    expect(result).toEqual({
      name: 'My set',
      data: {
        prefix: 'my-set',
        icons,
        aliases,
        categories,
        width: 24,
      },
    })
    expect(validate().name).toBe('my-set')
  })

  it.each([...reserved])('rejects reserved prefix %s', (prefix) => {
    expect(() => validate({ prefix })).toThrow('reserved')
  })

  it.each([
    { icons: {} },
    {
      icons: {
        box: { body: 23 },
      },
    },
    {
      icons: {
        box: { ...icons.box, hidden: true },
      },
    },
    {
      icons: { 'bad id': icons.box },
    },
    { prefix: 'bad/prefix' },
    { provider: 'remote' },
    { height: -1 },
    { width: '16' },
    {
      aliases: {
        mirror: { parent: 'missing' },
      },
    },
    {
      aliases: {
        mirror: { parent: 'box', body: '<script/>' },
      },
    },
    {
      categories: {
        Shapes: ['unknown'],
      },
    },
    {
      info: { name: 'unsafe -->' },
    },
  ])('rejects invalid data %j', (input) => {
    expect(() => validate(input)).toThrow()
  })

  it('bounds alias chains without limiting the number of siblings', () => {
    const aliases: Record<string, { parent: string }> = {}
    for (let i = 0; i < 32; i++) {
      aliases[`a${i}`] = {
        parent: i
          ? `a${i - 1}`
          : 'box',
      }
    }
    aliases.sibling = { parent: 'box' }
    expect(validate({ aliases }).data.aliases).toEqual(aliases)
    aliases.extra = { parent: 'a31' }
    expect(() => validate({ aliases })).toThrow('aliases')
    expect(() => validate({
      aliases: {
        loop: { parent: 'loop' },
      },
    })).toThrow('aliases')
  })

  it('rejects XML declarations and entities before parsing', () => {
    expect(() => cleanBody('<?xml version="1.0"?>')).toThrow('invalid')
    expect(() => cleanBody('<!DOCTYPE svg>')).toThrow('invalid')
  })
})
