import type { CustomSet } from '../data/custom'
import Dexie from 'dexie'

// Separate from the disposable offline cache.
const db = new Dexie('icones-custom')
db.version(1).stores({ sets: 'data.prefix' })
export const customSets = db.table<CustomSet, string>('sets')
export const localSets = new Map<string, CustomSet>()

export async function restoreCustomSets() {
  for (const set of await customSets.toArray())
    localSets.set(set.data.prefix, set)
}
