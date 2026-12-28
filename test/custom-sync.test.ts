import { expect, it, vi } from 'vitest'
import { settings } from '../src/sekiso/behavior/settings'
import { customSets, restoreCustomSets, setSettingsEditing } from '../src/store/custom'

it('coalesces cross-tab reloads until the last settings draft is closed', async () => {
  const reload = vi.fn()
  const Channel = vi.fn(class {
    onmessage?: (event: { data: string }) => void
  })
  vi.stubGlobal('BroadcastChannel', Channel)
  vi.stubGlobal('location', { reload })
  vi.spyOn(customSets, 'toArray').mockResolvedValue([])
  try {
    await restoreCustomSets()
    const changed = () => Channel.mock.instances[0].onmessage?.({ data: 'changed' })
    const instance = settings({
      id: 'sync',
      setSettingsEditing,
      nameFormats: [
        {
          id: 'bare',
          template: '{name}',
          visible: true,
          edited: false,
          custom: false,
        },
      ],
    })
    const unbind = settings.slots.root.bind?.({} as HTMLElement, instance.part('root'))
    instance.api.editNameFormat(null)
    instance.api.typeNameFormat('name', 'Unsaved')
    changed()
    changed()
    instance.api.editNameFormat('bare', 'Icon name only')
    instance.api.closeNameFormat()
    expect(reload).not.toHaveBeenCalled()

    instance.api.editNameFormat(null)
    instance.api.closeNameFormat()
    expect(reload).toHaveBeenCalledTimes(1)
    changed()
    expect(reload).toHaveBeenCalledTimes(2)

    instance.api.editNameFormat(null)
    changed()
    expect(reload).toHaveBeenCalledTimes(2)
    unbind?.()
    expect(reload).toHaveBeenCalledTimes(3)
  }
  finally {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  }
})
