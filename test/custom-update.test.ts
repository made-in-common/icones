import { afterEach, expect, it, vi } from 'vitest'
import { useCustomCollections } from '../src/hooks/custom-collections'
import { customSets } from '../src/store/custom'
import { bags, recentIconIds } from '../src/store/localstorage'

vi.mock('../src/data', () => ({
  reservedPrefixes: new Set(),
}))
vi.mock('../src/store/custom', () => ({
  customSets: {
    put: vi.fn(),
  },
  localSets: new Map([
    ['studio', {}],
  ]),
  notifyCustomSetsChanged: vi.fn(),
}))
vi.mock('../src/store/localstorage', () => ({
  bags: { value: [] },
  recentIconIds: { value: [] },
}))
vi.mock('../src/data/custom', async (importOriginal) => {
  const mod = await importOriginal<typeof import('../src/data/custom')>()
  return { ...mod, parseCustomSet: mod.validateCustomSet }
})

afterEach(() => vi.unstubAllGlobals())

it('prunes hidden icons and inherited aliases when replacing an import', async () => {
  const replace = vi.fn()
  vi.stubGlobal('location', { replace })
  const before = [
    'studio:box',
    'studio:hidden',
    'studio:shown',
    'studio:gone',
    'mdi:home',
  ]
  bags.value = [...before]
  recentIconIds.value = [...before]
  const imports = useCustomCollections()
  await imports.value.pickFile(new File([
    JSON.stringify({
      prefix: 'studio',
      icons: {
        box: { hidden: true, body: '<path/>' },
      },
      aliases: {
        hidden: { parent: 'box' },
        shown: { parent: 'box', hidden: false },
      },
    }),
  ], 'studio.json'))
  imports.value.saveImport()
  await vi.waitFor(() => expect(replace).toHaveBeenCalledOnce())
  expect(customSets.put).toHaveBeenCalledOnce()
  expect(bags.value).toEqual(['studio:shown', 'mdi:home'])
  expect(recentIconIds.value).toEqual(bags.value)
})
