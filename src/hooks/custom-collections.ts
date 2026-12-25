import type { CustomSet } from '../data/custom'
import { buildIcon } from 'iconify-icon'
import { collections, reservedPrefixes } from '../data'
import { maxImportBytes, parseCustomSet } from '../data/custom'
import { customSets } from '../store/custom'
import { bags, excludedCollectionIds, favoritedCollectionIds, recentCollectionIds, recentIconIds } from '../store/localstorage'

export function useCustomCollections() {
  const pending = shallowRef<CustomSet>()
  const error = shallowRef<'invalid' | 'reserved' | 'large' | 'storage' | ''>('')
  const busy = shallowRef(false)
  const preview = computed(() => {
    if (!pending.value)
      return null
    const { data, name } = pending.value
    const icons = Object.values(data.icons).filter(icon => !icon.hidden)
    return {
      name,
      prefix: data.prefix,
      count: icons.length,
      update: collections.some(c => c.id === data.prefix),
      samples: icons.slice(0, 5).map((icon) => {
        const { body, attributes } = buildIcon({ width: data.width ?? 16, height: data.height ?? 16, ...icon })
        return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${attributes.viewBox}">${body}</svg>`)}`
      }),
    }
  })

  async function readFile(file: File) {
    if (busy.value)
      return
    pending.value = undefined
    error.value = ''
    if (file.size > maxImportBytes) {
      error.value = 'large'
      return
    }
    busy.value = true
    try {
      pending.value = parseCustomSet(await file.text(), reservedPrefixes)
    }
    catch (e) {
      error.value = e instanceof Error && e.message === 'reserved'
        ? 'reserved'
        : 'invalid'
    }
    finally {
      busy.value = false
    }
  }

  async function save(remove?: string) {
    if (busy.value)
      return
    const set = remove ? undefined : pending.value
    const id = remove ?? set?.data.prefix
    if (!id || reservedPrefixes.has(id))
      return
    busy.value = true
    try {
      if (set) {
        if (preview.value?.update)
          await customSets.put(set)
        else
          await customSets.add(set)
      }
      else {
        await customSets.delete(id)
        for (const list of [excludedCollectionIds, favoritedCollectionIds, recentCollectionIds])
          list.value = list.value.filter(key => key !== id)
      }
      for (const list of [bags, recentIconIds]) {
        list.value = list.value.filter((key) => {
          const [prefix, icon] = key.split(':')
          return prefix !== id || Boolean(set?.data.icons[icon] || set?.data.aliases?.[icon])
        })
      }
      await nextTick()
      // Iconify has no unregister operation. Reset its cache and all derived search indexes.
      location.replace('/settings?tab=collections&filter=custom')
    }
    catch {
      error.value = 'storage'
      busy.value = false
    }
  }

  return computed(() => ({
    importPreview: preview.value,
    importError: error.value,
    importBusy: busy.value,
    pickFile: readFile,
    cancelImport: () => { pending.value = undefined },
    saveImport: () => void save(),
    removeImport: (id: string) => void save(id),
  }))
}
