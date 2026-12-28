import type { CustomSet } from '../data/custom'
import Dexie from 'dexie'

// Separate from the disposable offline cache.
const db = new Dexie('icones-custom')
db.version(1).stores({ sets: 'data.prefix' })
export const customSets = db.table<CustomSet, string>('sets')
export const localSets = new Map<string, CustomSet>()

let changes: BroadcastChannel | undefined
let editing = false
let reloadPending = false

function flushPendingReload() {
  if (!reloadPending || editing)
    return
  reloadPending = false
  location.reload()
}

export function setSettingsEditing(active: boolean) {
  editing = active
  flushPendingReload()
}

export function notifyCustomSetsChanged() {
  changes?.postMessage('changed')
}

export async function restoreCustomSets() {
  // The catalog and Iconify registry are initialized once per page.
  if (typeof BroadcastChannel !== 'undefined') {
    changes = new BroadcastChannel('icones-custom')
    changes.onmessage = ({ data }) => {
      if (data === 'changed') {
        reloadPending = true
        flushPendingReload()
      }
    }
  }
  for (const set of await customSets.toArray())
    localSets.set(set.data.prefix, set)
}
