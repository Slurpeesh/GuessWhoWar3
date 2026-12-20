import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type WorkerEvent = {
  request: { destination: string }
  waitUntil: (promise: Promise<unknown>) => void
  respondWith: (response: Promise<Response>) => void
}

const handlers = new Map<string, (event: WorkerEvent) => void>()
const cache = { addAll: vi.fn().mockResolvedValue(undefined), put: vi.fn().mockResolvedValue(undefined) }
const storage = { open: vi.fn().mockResolvedValue(cache), keys: vi.fn().mockResolvedValue([]), delete: vi.fn().mockResolvedValue(true), match: vi.fn() }
const scope = { addEventListener: (name: string, handler: (event: WorkerEvent) => void) => handlers.set(name, handler), skipWaiting: vi.fn(), clients: { claim: vi.fn().mockResolvedValue(undefined) } }

beforeEach(async () => {
  vi.resetModules()
  handlers.clear()
  storage.match.mockReset()
  storage.keys.mockResolvedValue([])
  vi.stubGlobal('self', scope)
  vi.stubGlobal('caches', storage)
  vi.stubGlobal('fetch', vi.fn())
  // Loaded separately: its WebWorker types are checked by tsconfig.worker.json.
  await vi.importActual('../src/app/workers/sw_images')
})
afterEach(() => vi.unstubAllGlobals())

async function event(name: string, destination = 'image') {
  const pending: Promise<unknown>[] = []
  let response: Promise<Response> | undefined
  const handler = handlers.get(name)
  if (!handler) throw new Error('Missing worker event: ' + name)
  handler({ request: { destination }, waitUntil: (promise) => { pending.push(promise) }, respondWith: (promise) => { response = promise } })
  await Promise.all(pending)
  return response ? await response : undefined
}

describe('image service worker', () => {
  it('preloads the unit catalog during installation', async () => {
    await event('install')
    expect(scope.skipWaiting).toHaveBeenCalledOnce()
    expect(cache.addAll).toHaveBeenCalledWith(expect.arrayContaining([expect.any(String)]))
  })
  it('removes only obsolete image caches and claims clients', async () => {
    storage.keys.mockResolvedValue(['guesswho-images-v1', 'guesswho-images-v2', 'unrelated'])
    await event('activate')
    expect(storage.delete).toHaveBeenCalledExactlyOnceWith('guesswho-images-v1')
    expect(scope.clients.claim).toHaveBeenCalledOnce()
  })
  it('serves cached images without fetching them', async () => {
    storage.match.mockResolvedValue(new Response('cached'))
    expect(await (await event('fetch'))?.text()).toBe('cached')
    expect(fetch).not.toHaveBeenCalled()
  })
  it('fetches uncached images and caches a copy', async () => {
    storage.match.mockResolvedValue(undefined)
    vi.mocked(fetch).mockResolvedValue(new Response('network'))
    expect(await (await event('fetch'))?.text()).toBe('network')
    expect(cache.put).toHaveBeenCalledWith({ destination: 'image' }, expect.any(Response))
  })
  it('returns an offline fallback on a network failure', async () => {
    storage.match.mockResolvedValue(undefined)
    vi.mocked(fetch).mockRejectedValue(new Error('Offline'))
    expect(await (await event('fetch'))?.text()).toContain('offline')
  })
  it('leaves non-image requests alone', async () => {
    expect(await event('fetch', 'script')).toBeUndefined()
    expect(storage.match).not.toHaveBeenCalled()
    expect(fetch).not.toHaveBeenCalled()
  })
})
