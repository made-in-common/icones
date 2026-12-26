import { loadIcon, loadIcons } from 'iconify-icon'
import { expect, it, vi } from 'vitest'
import { requestIconLoad } from '../src/utils/icon-render'
import { getSvg } from '../src/utils/svg/loader'

vi.mock('iconify-icon', () => ({
  getIcon: () => null,
  loadIcon: vi.fn(),
  loadIcons: vi.fn(),
}))

it('never sends unregistered icon IDs from a stale bag to Iconify', async () => {
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  const cancel = requestIconLoad('private-set:one', vi.fn())
  const cancelBundled = requestIconLoad('mdi:home', vi.fn())
  try {
    await Promise.resolve()
    expect(loadIcons).toHaveBeenCalledExactlyOnceWith(['mdi:home'], expect.any(Function))
    await expect(getSvg([], 'private-set:one')).rejects.toThrow('Missing local icon')
    await expect(getSvg([
      { id: 'private-set', name: 'Local', custom: true },
    ], 'private-set:one')).rejects.toThrow('Missing local icon')
    expect(loadIcon).not.toHaveBeenCalled()
    expect(fetch).not.toHaveBeenCalled()
  }
  finally {
    cancel()
    cancelBundled()
    vi.unstubAllGlobals()
  }
})
