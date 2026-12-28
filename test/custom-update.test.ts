import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useCustomCollections } from '../src/hooks/custom-collections'
import { localSets } from '../src/store/custom'
import { bags, recentIconIds } from '../src/store/localstorage'

vi.mock('../src/data', () => ({
  reservedPrefixes: new Set(),
}))
const customSets = vi.hoisted(() => ({
  get: vi.fn(),
  put: vi.fn(),
  delete: vi.fn(),
}))
vi.mock('dexie', () => ({
  default: class {
    version() {
      return {
        stores: vi.fn(),
      }
    }

    table() {
      return customSets
    }

    transaction(_mode: string, _table: unknown, run: () => Promise<boolean>) {
      return run()
    }
  },
}))
vi.mock('../src/store/localstorage', () => ({
  bags: { value: [] },
  recentIconIds: { value: [] },
}))
vi.mock('../src/data/custom', async (importOriginal) => {
  const mod = await importOriginal<typeof import('../src/data/custom')>()
  return { ...mod, parseCustomSet: mod.validateCustomSet }
})

const original = {
  name: 'Studio',
  data: {
    prefix: 'studio',
    icons: {
      box: { body: '<path/>' },
    },
  },
}

beforeEach(() => {
  vi.resetAllMocks()
  localSets.clear()
  customSets.get.mockResolvedValue(original)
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
  // Another tab imported this prefix since the catalog was loaded.
  expect(imports.value.importPreview?.update).toBe(true)
  imports.value.saveImport()
  await vi.waitFor(() => expect(replace).toHaveBeenCalledOnce())
  expect(customSets.put).toHaveBeenCalledOnce()
  expect(bags.value).toEqual(['studio:shown', 'mdi:home'])
  expect(recentIconIds.value).toEqual(bags.value)
})

it.each([
  ['created', undefined, original],
  [
    'replaced',
    original,
    { ...original, revision: 'new' },
  ],
  ['deleted', original, undefined],
] as const)('rejects a stale preview after another tab %s the set', async (_, before, after) => {
  customSets.get.mockResolvedValueOnce(before).mockResolvedValue(after)
  const imports = useCustomCollections()
  await imports.value.pickFile(new File([
    JSON.stringify(original.data),
  ], 'studio.json'))
  expect(imports.value.importPreview?.update).toBe(Boolean(before))
  imports.value.saveImport()
  await vi.waitFor(() => expect(imports.value.importError).toBe('conflict'))
  expect(imports.value.importPreview).toBeNull()
  expect(customSets.put).not.toHaveBeenCalled()
})

it('preserves a replacement and bag entries when an old tab confirms deletion', async () => {
  localSets.set('studio', { ...original, revision: 'first' })
  customSets.get.mockResolvedValue({ ...original, revision: 'second' })
  bags.value = ['studio:box']
  const imports = useCustomCollections()
  imports.value.removeImport('studio')
  await vi.waitFor(() => expect(imports.value.importError).toBe('conflict'))
  expect(customSets.delete).not.toHaveBeenCalled()
  expect(bags.value).toEqual(['studio:box'])
})
