import type { CustomSet } from '../data/custom'
import { buildIcon } from 'iconify-icon'
import { reservedPrefixes } from '../data'
import { parseCustomSet, visibleCustomIcons } from '../data/custom'
import { customSets, localSets, notifyCustomSetsChanged } from '../store/custom'
import { bags, excludedCollectionIds, favoritedCollectionIds, recentCollectionIds, recentIconIds } from '../store/localstorage'

export function useCustomCollections() {
  const pending = shallowRef<CustomSet>()
  const error = shallowRef<'aliases' | 'invalid' | 'reserved' | 'storage' | ''>('')
  const busy = shallowRef(false)
  const visible = computed(() => pending.value
    ? visibleCustomIcons(pending.value.data)
    : {})
  const preview = computed(() => {
    if (!pending.value)
      return null
    const { data, name } = pending.value
    const icons = Object.values(visible.value)
    return {
      name,
      prefix: data.prefix,
      count: icons.length,
      update: localSets.has(data.prefix),
      samples: icons.slice(0, 5).map((icon) => {
        const { body, attributes } = buildIcon(icon)
        return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${attributes.viewBox}">${body}</svg>`)}`
      }),
    }
  })

  async function readFile(file: File) {
    if (busy.value)
      return
    pending.value = undefined
    error.value = ''
    busy.value = true
    try {
      pending.value = {
        ...parseCustomSet(await file.text(), reservedPrefixes),
        fileSize: file.size,
      }
    }
    catch (e) {
      error.value = e instanceof Error && (e.message === 'reserved' || e.message === 'aliases')
        ? e.message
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
          return prefix !== id || Boolean(set && Object.hasOwn(visible.value, icon))
        })
      }
      await nextTick()
      notifyCustomSetsChanged()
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
    cancelImport: () => {
      pending.value = undefined
      error.value = ''
    },
    saveImport: () => void save(),
    removeImport: (id: string) => void save(id),
  }))
}
