import { restoreCustomSets } from './store/custom'

// Build the catalog and its search indexes only after the local sets are available.
restoreCustomSets().catch((error) => {
  console.warn('Could not restore local collections', error)
}).then(() => import('./bootstrap'))
