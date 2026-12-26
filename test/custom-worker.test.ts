import type { WorkerPackMessage } from '../src/utils/worker/types'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'

const post = vi.fn()

beforeAll(async () => {
  vi.stubGlobal('postMessage', post)
  vi.stubGlobal('onmessage', null)
  await import('../src/utils/worker/index')
})

afterAll(() => vi.unstubAllGlobals())

it.each(['jsx', 'tsx', 'react-native'] as const)('keeps stored metadata inside comments in %s ZIP exports', async (type) => {
  const name = '*/marker/*'
  const sets = [
    {
      id: 'legacy',
      name,
      custom: true,
      prepacked: {
        prefix: 'legacy',
        icons: {
          box: { body: '<path d="M0 0h8v8Z"/>' },
        },
        aliases: {
          mirror: { parent: 'box', hFlip: true },
        },
      },
    },
  ]
  const data: WorkerPackMessage<'pack-zip'> = {
    operation: 'pack-zip',
    payload: {
      name: 'icons',
      icons: ['legacy:mirror'],
      type,
    },
    collections: new TextEncoder().encode(JSON.stringify(sets)).buffer,
  }
  post.mockClear()
  const receive: (event: MessageEvent) => void = globalThis.onmessage!
  await receive(new MessageEvent('message', { data }))
  expect(post).toHaveBeenCalledOnce()
  // client-zip stores file contents uncompressed.
  const output = new TextDecoder().decode(post.mock.calls[0][0].blob)
  expect(output).toContain('Icon from * /marker/*')
  expect(output).not.toContain(name)
})
